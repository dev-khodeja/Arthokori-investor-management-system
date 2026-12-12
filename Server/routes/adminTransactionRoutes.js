import express from 'express';
import { User } from '../models/User.js';
import { Transaction } from '../models/Transaction.js';
import { Expense } from '../models/Expense.js';
import { Notification } from '../models/Notification.js';
import { accountantOrAdminMiddleware, requirePermission } from '../middleware/auth.js';
import { sendEmail, emailTemplates, BRAND_NAME } from '../config/email.js';
import { createAuditLog } from '../utils/auditLog.js';
import { applyTransactionApproval } from '../utils/transactionEffects.js';

const router = express.Router();

router.get('/pending', accountantOrAdminMiddleware, requirePermission('transactions'), async (req, res) => {
  try {
    const transactions = await Transaction.find({ status: 'pending' }).sort({ createdAt: -1 });
    const accountNos = [...new Set(transactions.map(t => t.accountNo))];
    const users = await User.find({ accountNo: { $in: accountNos } }).select('accountNo fullName email phone');
    const userMap = Object.fromEntries(users.map(u => [u.accountNo, u]));
    return res.json({ success: true, data: transactions.map(t => ({ ...t.toObject(), user: userMap[t.accountNo] || null })) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/all', accountantOrAdminMiddleware, requirePermission('transactions'), async (req, res) => {
  try {
    const { page = 1, limit = 20, status, type, accountNo, month, year } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (accountNo) filter.accountNo = accountNo;
    if (month || year) {
      const y = parseInt(year) || new Date().getFullYear();
      if (month) { const m = parseInt(month); filter.createdAt = { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) }; }
      else filter.createdAt = { $gte: new Date(y, 0, 1), $lt: new Date(y + 1, 0, 1) };
    }
    const lim = Math.min(500, Math.max(1, Number(limit) || 20));
    const pg = Math.max(1, Number(page) || 1);
    const transactions = await Transaction.find(filter).sort({ createdAt: -1 }).limit(lim).skip((pg - 1) * lim);
    const accountNos = [...new Set(transactions.map(t => t.accountNo))];
    const users = await User.find({ accountNo: { $in: accountNos } }).select('accountNo fullName');
    const userMap = Object.fromEntries(users.map(u => [u.accountNo, u]));
    return res.json({ success: true, data: transactions.map(t => ({ ...t.toObject(), user: userMap[t.accountNo] || null })), total: await Transaction.countDocuments(filter) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.put('/:id/approve', accountantOrAdminMiddleware, requirePermission('transactions'), async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ _id: req.params.id });
    if (!transaction) return res.status(404).json({ success: false, message: 'Transaction not found' });
    const result = await applyTransactionApproval({
      transaction, approvedByLabel: req.admin.email, approvedByRole: req.admin.role,
    });
    if (!result.ok) return res.status(result.status).json({ success: false, message: result.message });
    return res.json({ success: true, message: 'Transaction approved', data: result.transaction });
  } catch (err) {
    console.error('Approve error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/:id/reject', accountantOrAdminMiddleware, requirePermission('transactions'), async (req, res) => {
  try {
    const { reason } = req.body;
    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      { $set: { status: 'rejected', rejectionReason: String(reason || '').trim() || 'No reason provided', approvedBy: req.admin.email } },
      { new: true }
    );
    if (!transaction) {
      const exists = await Transaction.exists({ _id: req.params.id });
      return res.status(exists ? 400 : 404).json({ success: false, message: exists ? 'Transaction already processed' : 'Transaction not found' });
    }
    if (transaction.expenseId) await Expense.findOneAndUpdate({ _id: transaction.expenseId }, { status: 'rejected', rejectionReason: transaction.rejectionReason, approvedBy: req.admin.email });
    const user = await User.findOne({ accountNo: transaction.accountNo });
    if (user) {
      await Notification.create({ accountNo: transaction.accountNo, title: 'Transaction Rejected ❌', message: `Your ${transaction.type.replace(/_/g, ' ')} of ৳${transaction.amount} was rejected. Reason: ${transaction.rejectionReason}`, type: 'warning', sentBy: req.admin.email });
      sendEmail(user.email, `${BRAND_NAME} — Transaction rejected`, emailTemplates.userRejected(user, transaction.type, transaction.amount, transaction.rejectionReason)).catch(() => {});
    }
    await createAuditLog(req.admin.email, req.admin.role, 'Transaction rejected', transaction.accountNo, { transactionId: transaction._id, reason });
    return res.json({ success: true, message: 'Transaction rejected', data: transaction });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
