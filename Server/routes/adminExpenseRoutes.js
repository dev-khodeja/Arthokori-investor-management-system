import express from 'express';
import { User } from '../models/User.js';
import { Expense } from '../models/Expense.js';
import { Transaction } from '../models/Transaction.js';
import { Notification } from '../models/Notification.js';
import { accountantOrAdminMiddleware, requirePermission } from '../middleware/auth.js';
import { sendEmail, emailTemplates, BRAND_NAME } from '../config/email.js';

const router = express.Router();

router.get('/', accountantOrAdminMiddleware, requirePermission('expenses'), async (req, res) => {
  try {
    const { status, accountNo, month, year, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (accountNo) filter.accountNo = accountNo;
    if (month) filter.month = parseInt(month);
    if (year) filter.year = parseInt(year);
    const expenses = await Expense.find(filter).sort({ createdAt: -1 }).limit(Number(limit)).skip((Number(page) - 1) * Number(limit));
    const accountNos = [...new Set(expenses.map(e => e.accountNo))];
    const users = await User.find({ accountNo: { $in: accountNos } }).select('accountNo fullName');
    const userMap = Object.fromEntries(users.map(u => [u.accountNo, u]));
    return res.json({ success: true, data: expenses.map(e => ({ ...e.toObject(), user: userMap[e.accountNo] || null })), total: await Expense.countDocuments(filter) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.put('/:id/approve', accountantOrAdminMiddleware, requirePermission('expenses'), async (req, res) => {
  try {
    const expense = await Expense.findOne({ _id: req.params.id });
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found' });
    if (expense.status !== 'pending') return res.status(400).json({ success: false, message: 'Expense already processed' });
    const user = await User.findOne({ accountNo: expense.accountNo });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.balance < expense.amount) return res.status(400).json({ success: false, message: 'User has insufficient balance' });
    user.balance -= expense.amount;
    await user.save();
    expense.status = 'approved';
    expense.approvedBy = req.admin.email;
    await expense.save();
    const txn = await Transaction.create({ accountNo: expense.accountNo, type: 'expense', amount: expense.amount, description: `${expense.category}: ${expense.description || ''}`.trim(), status: 'approved', approvedBy: req.admin.email, expenseCategory: expense.category, expenseId: expense._id });
    expense.transactionId = txn._id;
    await expense.save();
    await Notification.create({ accountNo: expense.accountNo, title: '✅ Expense Approved', message: `Your ${expense.category} expense of ৳${expense.amount} has been approved.`, type: 'success', sentBy: req.admin.email });
    await sendEmail(user.email, `${BRAND_NAME} — Expense approved`, emailTemplates.expenseApproved(user, expense));
    return res.json({ success: true, message: 'Expense approved', data: expense });
  } catch (err) {
    console.error('Expense approve error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/:id/reject', accountantOrAdminMiddleware, requirePermission('expenses'), async (req, res) => {
  try {
    const { reason } = req.body;
    const expense = await Expense.findOne({ _id: req.params.id });
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found' });
    if (expense.status !== 'pending') return res.status(400).json({ success: false, message: 'Expense already processed' });
    expense.status = 'rejected';
    expense.rejectionReason = reason?.trim() || 'No reason provided';
    expense.approvedBy = req.admin.email;
    await expense.save();
    const user = await User.findOne({ accountNo: expense.accountNo });
    if (user) {
      await Notification.create({ accountNo: expense.accountNo, title: '❌ Expense Rejected', message: `Your ${expense.category} expense rejected. ${expense.rejectionReason}`, type: 'warning', sentBy: req.admin.email });
      await sendEmail(user.email, `${BRAND_NAME} — Expense rejected`, emailTemplates.expenseRejected(user, expense, expense.rejectionReason));
    }
    return res.json({ success: true, message: 'Expense rejected', data: expense });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
