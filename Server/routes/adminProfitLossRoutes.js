import express from 'express';
import { User } from '../models/User.js';
import { Transaction } from '../models/Transaction.js';
import { Notification } from '../models/Notification.js';
import { adminMiddleware, adminOnlyMiddleware } from '../middleware/auth.js';
import { sendEmail, emailTemplates, BRAND_NAME } from '../config/email.js';
import { createAuditLog } from '../utils/auditLog.js';

const router = express.Router();

router.post('/', adminOnlyMiddleware, async (req, res) => {
  try {
    const { accountNo, type, amount, description } = req.body;
    if (!accountNo || !type || !amount) return res.status(400).json({ success: false, message: 'accountNo, type, amount required' });
    if (!['profit', 'loss'].includes(type)) return res.status(400).json({ success: false, message: 'Type must be profit or loss' });
    const user = await User.findOne({ accountNo });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (type === 'profit') { user.balance += Number(amount); }
    else { if (user.balance < Number(amount)) return res.status(400).json({ success: false, message: 'Insufficient balance' }); user.balance -= Number(amount); }
    const transaction = await Transaction.create({ accountNo, type, amount: Number(amount), description: description?.trim(), status: 'approved', approvedBy: req.admin.email });
    await user.save();
    await Notification.create({ accountNo, title: type === 'profit' ? '📈 Profit Added' : '📉 Loss Applied', message: `৳${amount} ${type} has been applied to your account.`, type: type === 'profit' ? 'success' : 'warning', sentBy: req.admin.email });
    await sendEmail(user.email, `${BRAND_NAME} — ${type === 'profit' ? 'Profit' : 'Loss'} update`, emailTemplates.profitLoss(user, type, amount));
    await createAuditLog(req.admin.email, req.admin.role, `${type} applied`, accountNo, { amount });
    return res.status(201).json({ success: true, message: `${type} applied successfully`, data: transaction });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/history', adminMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await Transaction.find({ type: { $in: ['profit', 'loss'] } }).sort({ createdAt: -1 }).limit(100) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/monthly', adminOnlyMiddleware, async (req, res) => {
  try {
    const y = parseInt(req.query.year) || new Date().getFullYear();
    const m = parseInt(req.query.month) || new Date().getMonth() + 1;
    const data = await Transaction.aggregate([
      { $match: { type: { $in: ['profit', 'loss'] }, status: 'approved', createdAt: { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) } } },
      { $group: { _id: { accountNo: '$accountNo', type: '$type' }, total: { $sum: '$amount' } } }
    ]);
    const reportMap = {};
    data.forEach(({ _id, total }) => {
      if (!reportMap[_id.accountNo]) reportMap[_id.accountNo] = { accountNo: _id.accountNo, profit: 0, loss: 0 };
      reportMap[_id.accountNo][_id.type] = total;
    });
    const report = Object.values(reportMap).map(r => ({ ...r, net: r.profit - r.loss }));
    const users = await User.find({ accountNo: { $in: report.map(r => r.accountNo) } }).select('accountNo fullName');
    const userMap = Object.fromEntries(users.map(u => [u.accountNo, u.fullName]));
    return res.json({ success: true, data: report.map(r => ({ ...r, fullName: userMap[r.accountNo] || 'Unknown' })), year: y, month: m });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
