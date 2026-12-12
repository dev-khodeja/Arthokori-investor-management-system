import express from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import { Transaction } from '../models/Transaction.js';
import { Expense } from '../models/Expense.js';
import { authMiddleware } from '../middleware/auth.js';
import { isValidBDPhone, isValidEmail, isStrongPassword } from '../utils/validators.js';

const router = express.Router();

router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { fullName, email, phone, currentPassword, newPassword } = req.body;
    const user = await User.findOne({ _id: req.user._id });
    if (fullName) user.fullName = fullName.trim();
    if (phone) {
      if (!isValidBDPhone(phone)) return res.status(400).json({ success: false, message: 'Invalid Bangladeshi phone number' });
      user.phone = phone.trim();
    }
    if (email && email !== user.email) {
      if (!isValidEmail(email)) return res.status(400).json({ success: false, message: 'Invalid email address' });
      const exists = await User.findOne({ email: email.toLowerCase(), _id: { $ne: user._id } });
      if (exists) return res.status(409).json({ success: false, message: 'Email already in use' });
      user.email = email.toLowerCase().trim();
    }
    if (currentPassword && newPassword) {
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) return res.status(400).json({ success: false, message: 'Current password is incorrect' });
      if (!isStrongPassword(newPassword)) return res.status(400).json({ success: false, message: 'New password is not strong enough' });
      user.password = await bcrypt.hash(newPassword, 12);
    }
    await user.save();
    const updated = await User.findById(user._id).select('-password');
    return res.json({ success: true, message: 'Profile updated', data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/dashboard', authMiddleware, async (req, res) => {
  try {
    const accountNo = req.user.accountNo;
    const now = new Date();
    const currentYear = now.getFullYear();

    const agg = await Transaction.aggregate([
      { $match: { accountNo, status: 'approved' } },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }
    ]);
    const totals = {};
    agg.forEach(a => { totals[a._id] = { total: a.total, count: a.count }; });

    const monthlyAgg = await Transaction.aggregate([
      { $match: { accountNo, status: 'approved', createdAt: { $gte: new Date(`${currentYear}-01-01`), $lt: new Date(`${currentYear + 1}-01-01`) } } },
      { $group: { _id: { month: { $month: '$createdAt' }, type: '$type' }, total: { $sum: '$amount' } } },
      { $sort: { '_id.month': 1 } }
    ]);

    const monthly = Array.from({ length: 12 }, (_, i) => {
      const month = i + 1;
      const find = (type) => monthlyAgg.find(d => d._id.month === month && d._id.type === type)?.total || 0;
      return { month, addMoney: find('add_money'), donation: find('donation'), withdraw: find('withdraw'), expense: find('expense'), profit: find('profit'), loss: find('loss') };
    });

    const yearlyAgg = await Transaction.aggregate([
      { $match: { accountNo, status: 'approved', createdAt: { $gte: new Date(`${currentYear - 4}-01-01`) } } },
      { $group: { _id: { year: { $year: '$createdAt' }, type: '$type' }, total: { $sum: '$amount' } } },
      { $sort: { '_id.year': 1 } }
    ]);
    const yearlyMap = {};
    yearlyAgg.forEach(a => {
      if (!yearlyMap[a._id.year]) yearlyMap[a._id.year] = { year: a._id.year };
      yearlyMap[a._id.year][a._id.type] = a.total;
    });

    const totalTransactions = await Transaction.countDocuments({ accountNo });
    const pendingCount = await Transaction.countDocuments({ accountNo, status: 'pending' });
    const expenseAgg = await Expense.aggregate([
      { $match: { accountNo, status: 'approved' } },
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } }
    ]);

    return res.json({
      success: true,
      data: {
        balance: req.user.balance,
        totalAddMoney: totals['add_money']?.total || 0,
        totalDonation: totals['donation']?.total || 0,
        totalWithdraw: totals['withdraw']?.total || 0,
        totalTransfer: totals['transfer']?.total || 0,
        totalProfit: totals['profit']?.total || 0,
        totalLoss: totals['loss']?.total || 0,
        totalExpense: expenseAgg.reduce((s, e) => s + e.total, 0),
        totalTransactions, pendingCount,
        expenseByCategory: expenseAgg, monthly, yearly: Object.values(yearlyMap),
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/accountants', authMiddleware, async (req, res) => {
  try {
    const accountants = await Admin.find({ role: 'accountant', isActive: true }).select('name email role');
    return res.json({ success: true, data: accountants });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/admins', authMiddleware, async (req, res) => {
  try {
    const admins = await Admin.find({ role: 'admin', isActive: true }).select('name email role');
    return res.json({ success: true, data: admins });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

export default router;
