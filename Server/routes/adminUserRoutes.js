import express from 'express';
import { User } from '../models/User.js';
import { Transaction } from '../models/Transaction.js';
import { Expense } from '../models/Expense.js';
import { adminMiddleware, adminOnlyMiddleware, accountantOrAdminMiddleware, requirePermission } from '../middleware/auth.js';
import { createAuditLog } from '../utils/auditLog.js';

const router = express.Router();

router.get('/', adminMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const filter = {};
    if (search) filter.$or = [{ fullName: { $regex: search, $options: 'i' } }, { accountNo: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
    const selectFields = req.admin.role === 'accountant' ? 'fullName accountNo isActive createdAt' : '-password';
    const users = await User.find(filter).select(selectFields).sort({ createdAt: -1 }).limit(Number(limit)).skip((Number(page) - 1) * Number(limit));
    return res.json({ success: true, data: users, total: await User.countDocuments(filter) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/list-for-chat', accountantOrAdminMiddleware, requirePermission('messaging'), async (req, res) => {
  try { return res.json({ success: true, data: await User.find({ isActive: true }).select('fullName accountNo email').sort({ fullName: 1 }) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/:accountNo', adminOnlyMiddleware, async (req, res) => {
  try {
    const user = await User.findOne({ accountNo: req.params.accountNo }).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const transactions = await Transaction.find({ accountNo: req.params.accountNo }).sort({ createdAt: -1 }).limit(10);
    const agg = await Transaction.aggregate([{ $match: { accountNo: req.params.accountNo, status: 'approved' } }, { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }]);
    const totals = {};
    agg.forEach(a => { totals[a._id] = { total: a.total, count: a.count }; });
    const expenseAgg = await Expense.aggregate([{ $match: { accountNo: req.params.accountNo, status: 'approved' } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]);
    return res.json({ success: true, data: { ...user.toObject(), recentTransactions: transactions, totals: { addMoney: totals['add_money']?.total || 0, donation: totals['donation']?.total || 0, transfer: totals['transfer']?.total || 0, withdraw: totals['withdraw']?.total || 0, profit: totals['profit']?.total || 0, loss: totals['loss']?.total || 0, expense: expenseAgg[0]?.total || 0 } } });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/:accountNo/transactions', adminMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20, status, type, month, year } = req.query;
    const filter = { accountNo: req.params.accountNo };
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (month || year) {
      const y = parseInt(year) || new Date().getFullYear();
      if (month) { const m = parseInt(month); filter.createdAt = { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) }; }
      else filter.createdAt = { $gte: new Date(y, 0, 1), $lt: new Date(y + 1, 0, 1) };
    }
    const transactions = await Transaction.find(filter).sort({ createdAt: -1 }).limit(Number(limit)).skip((Number(page) - 1) * Number(limit));
    return res.json({ success: true, data: transactions, total: await Transaction.countDocuments(filter) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/:accountNo/report', adminMiddleware, async (req, res) => {
  try {
    const accountNo = req.params.accountNo;
    const y = parseInt(req.query.year) || new Date().getFullYear();
    const user = await User.findOne({ accountNo }).select('fullName email accountNo balance');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const monthlyAgg = await Transaction.aggregate([
      { $match: { accountNo, status: 'approved', createdAt: { $gte: new Date(`${y}-01-01`), $lt: new Date(`${y + 1}-01-01`) } } },
      { $group: { _id: { month: { $month: '$createdAt' }, type: '$type' }, total: { $sum: '$amount' } } },
      { $sort: { '_id.month': 1 } }
    ]);
    const monthly = Array.from({ length: 12 }, (_, i) => {
      const month = i + 1;
      const find = (type) => monthlyAgg.find(d => d._id.month === month && d._id.type === type)?.total || 0;
      const addMoney = find('add_money'), withdraw = find('withdraw'), expense = find('expense'), profit = find('profit'), loss = find('loss'), donation = find('donation');
      return { month, addMoney, withdraw, expense, profit, loss, donation, net: addMoney + profit - withdraw - expense - loss - donation };
    });
    const expenseByCategory = await Expense.aggregate([{ $match: { accountNo, status: 'approved', year: y } }, { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } }]);
    return res.json({ success: true, data: { user, monthly, expenseByCategory, year: y } });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.put('/:accountNo/toggle-status', adminOnlyMiddleware, async (req, res) => {
  try {
    const user = await User.findOne({ accountNo: req.params.accountNo });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.isActive = !user.isActive;
    await user.save();
    await createAuditLog(req.admin.email, req.admin.role, `User ${user.isActive ? 'activated' : 'deactivated'}`, user.accountNo);
    return res.json({ success: true, message: `User ${user.isActive ? 'activated' : 'deactivated'}`, isActive: user.isActive });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.delete('/:accountNo', adminOnlyMiddleware, async (req, res) => {
  try {
    if (req.body.confirmText !== 'DELETE') return res.status(400).json({ success: false, message: 'Please confirm with "DELETE"' });
    const user = await User.findOneAndDelete({ accountNo: req.params.accountNo });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    await createAuditLog(req.admin.email, req.admin.role, 'User deleted', req.params.accountNo, { userName: user.fullName });
    return res.json({ success: true, message: 'User deleted' });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
