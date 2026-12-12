import express from 'express';
import bcrypt from 'bcryptjs';
import { Admin } from '../models/Admin.js';
import { User } from '../models/User.js';
import { Transaction } from '../models/Transaction.js';
import { Expense } from '../models/Expense.js';
import { Notification } from '../models/Notification.js';
import { Message } from '../models/Message.js';
import { adminMiddleware } from '../middleware/auth.js';
import { isValidEmail, isStrongPassword } from '../utils/validators.js';
import { createAuditLog } from '../utils/auditLog.js';

const router = express.Router();

router.get('/settings', adminMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await Admin.findById(req.admin._id).select('-password') }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.put('/settings', adminMiddleware, async (req, res) => {
  try {
    const { name, email, currentPassword, newPassword } = req.body;
    const admin = await Admin.findById(req.admin._id);
    if (name) admin.name = name.trim();
    if (email && email !== admin.email) {
      if (!isValidEmail(email)) return res.status(400).json({ success: false, message: 'Invalid email address' });
      const exists = await Admin.findOne({ email: email.toLowerCase(), _id: { $ne: admin._id } });
      if (exists) return res.status(409).json({ success: false, message: 'Email already in use' });
      admin.email = email.toLowerCase().trim();
    }
    if (currentPassword && newPassword) {
      const isMatch = await bcrypt.compare(currentPassword, admin.password);
      if (!isMatch) return res.status(400).json({ success: false, message: 'Current password is incorrect' });
      if (!isStrongPassword(newPassword)) return res.status(400).json({ success: false, message: 'New password is not strong enough' });
      admin.password = await bcrypt.hash(newPassword, 12);
    }
    await admin.save();
    await createAuditLog(req.admin.email, req.admin.role, 'Admin settings updated');
    return res.json({ success: true, data: await Admin.findById(admin._id).select('-password') });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/stats', adminMiddleware, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({ isActive: true });
    const pendingTransactions = await Transaction.countDocuments({ status: 'pending' });
    const pendingExpenses = await Expense.countDocuments({ status: 'pending' });
    const balanceAgg = await User.aggregate([{ $match: {} }, { $group: { _id: null, total: { $sum: '$balance' } } }]);
    const profitAgg = await Transaction.aggregate([{ $match: { type: 'profit', status: 'approved' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]);
    const lossAgg = await Transaction.aggregate([{ $match: { type: 'loss', status: 'approved' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]);
    const newUsersThisMonth = await User.countDocuments({ createdAt: { $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } });
    const unreadNotifications = await Notification.countDocuments({ accountNo: 'ADMIN', isRead: false });
    const unreadMessages = await Message.countDocuments({ recipientId: req.admin.email, isRead: false });
    return res.json({ success: true, data: { totalUsers, pendingTransactions, pendingExpenses, totalBalance: balanceAgg[0]?.total || 0, totalProfit: profitAgg[0]?.total || 0, totalLoss: lossAgg[0]?.total || 0, netPL: (profitAgg[0]?.total || 0) - (lossAgg[0]?.total || 0), newUsersThisMonth, unreadNotifications, unreadMessages } });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/stats/pie-chart', adminMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await Transaction.aggregate([{ $match: { status: 'approved' } }, { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }]) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
