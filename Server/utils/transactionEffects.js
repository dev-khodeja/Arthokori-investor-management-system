import { User } from '../models/User.js';
import { Transaction } from '../models/Transaction.js';
import { Expense } from '../models/Expense.js';
import { Notification } from '../models/Notification.js';
import { SystemSettings } from '../models/SystemSettings.js';
import { sendEmail, emailTemplates, BRAND_NAME } from '../config/email.js';
import { sendPushToUser } from './push.js';
import { createAuditLog } from './auditLog.js';

const CREDIT_TYPES = ['add_money', 'profit'];
const DEBIT_TYPES = ['transfer', 'expense', 'withdraw', 'loss', 'donation'];

export async function applyTransactionApproval({ transaction, approvedByLabel, approvedByRole = 'system' }) {
  if (transaction.status !== 'pending') {
    return { ok: false, status: 400, message: 'Transaction already processed' };
  }
  const user = await User.findOne({ accountNo: transaction.accountNo });
  if (!user) return { ok: false, status: 404, message: 'User not found' };

  // Claim atomically: only one approver can move a txn out of 'pending'
  const claimed = await Transaction.findOneAndUpdate(
    { _id: transaction._id, status: 'pending' },
    { $set: { status: 'approved', approvedBy: approvedByLabel } },
    { new: true }
  );
  if (!claimed) return { ok: false, status: 400, message: 'Transaction already processed' };

  const amount = claimed.amount;
  const rollback = async (message) => {
    await Transaction.updateOne({ _id: claimed._id }, { $set: { status: 'pending', approvedBy: null } });
    return { ok: false, status: 400, message };
  };

  let updatedUser = user;
  if (CREDIT_TYPES.includes(claimed.type)) {
    updatedUser = await User.findOneAndUpdate({ _id: user._id }, { $inc: { balance: amount } }, { new: true });
  } else if (DEBIT_TYPES.includes(claimed.type)) {
    // Debit only if the balance still covers it; otherwise roll back to pending
    updatedUser = await User.findOneAndUpdate(
      { _id: user._id, balance: { $gte: amount } },
      { $inc: { balance: -amount } },
      { new: true }
    );
    if (!updatedUser) return rollback('Insufficient balance');
  }

  if (claimed.type === 'donation') {
    await Transaction.updateOne({ _id: claimed._id }, { $set: { balanceDeducted: true } });
    claimed.balanceDeducted = true;
    await SystemSettings.patch({ $inc: { donationBalance: amount, donationLifetimeTotal: amount } });
  }

  if (claimed.type === 'transfer' && claimed.toAccountNo) {
    const recipient = await User.findOneAndUpdate({ accountNo: claimed.toAccountNo }, { $inc: { balance: amount } }, { new: true });
    if (recipient) {
      const msg = `You received ৳${amount} from account ${claimed.accountNo}.`;
      await Notification.create({ accountNo: claimed.toAccountNo, title: 'Transfer received', message: msg, type: 'success' });
      sendEmail(recipient.email, `${BRAND_NAME} — Transfer received`, emailTemplates.adminNotification(recipient, 'Transfer received', msg)).catch(() => {});
    } else {
      await User.updateOne({ _id: user._id }, { $inc: { balance: amount } });
      await Transaction.updateOne({ _id: claimed._id }, { $set: { status: 'rejected', rejectionReason: 'Recipient account not found' } });
      return { ok: false, status: 404, message: 'Recipient account not found' };
    }
  }

  if (claimed.type === 'expense' && claimed.expenseId) {
    await Expense.findOneAndUpdate({ _id: claimed.expenseId }, { status: 'approved', approvedBy: approvedByLabel });
  }

  transaction.status = claimed.status;
  transaction.approvedBy = claimed.approvedBy;

  await Notification.create({ accountNo: claimed.accountNo, title: 'Transaction approved', message: `Your ${claimed.type.replace(/_/g, ' ')} of ৳${amount} has been approved.`, type: 'success', sentBy: approvedByLabel });
  sendEmail(user.email, `${BRAND_NAME} — Transaction approved`, emailTemplates.userApproved(user, claimed.type, amount)).catch(() => {});
  sendPushToUser(claimed.accountNo, { title: 'Transaction approved', body: `৳${amount} approved` }).catch(() => {});
  await createAuditLog(approvedByLabel, approvedByRole, 'Transaction approved', claimed.accountNo, { transactionId: claimed._id, amount });

  return { ok: true, transaction: claimed, user: updatedUser || user };
}

export default applyTransactionApproval;
