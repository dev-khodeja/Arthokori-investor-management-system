import express from 'express';
import { User } from '../models/User.js';
import { Transaction } from '../models/Transaction.js';
import { Notification } from '../models/Notification.js';
import { SystemSettings } from '../models/SystemSettings.js';
import { authMiddleware } from '../middleware/auth.js';
import { idempotencyMiddleware } from '../middleware/idempotency.js';
import { upload } from '../config/cloudinary.js';
import { emailTemplates, notifyAdminAndAccountants, esc } from '../config/email.js';
import { isValidBDPhone } from '../utils/validators.js';
import { getPaymentProvider } from '../services/payments/index.js';

const router = express.Router();
const profitLossRouter = express.Router();

const parseAmount = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};
const detailRow = (k, v) => `<tr><td style="padding:10px 14px;background:#f7f1e3;font-weight:600;border-bottom:1px solid #e7e2d6;">${k}</td><td style="padding:10px 14px;border-bottom:1px solid #e7e2d6;">${v}</td></tr>`;
const taka = (n) => `৳${Number(n).toLocaleString('en-IN')}`;
const alertStaff = (subject, html) => { notifyAdminAndAccountants(subject, html).catch(() => {}); };
const currentProvider = async () => getPaymentProvider(await SystemSettings.get());

const requirePhone = (type, phone) => {
  if (['add_money', 'donation', 'transfer', 'withdraw'].includes(type)) {
    if (!phone) return 'Phone number is required for this transaction';
    if (!isValidBDPhone(phone)) return 'Please provide a valid Bangladeshi phone number';
  }
  return null;
};

router.post('/add-money', authMiddleware, idempotencyMiddleware, async (req, res) => {
  try {
    const { description, phone } = req.body;
    const amount = parseAmount(req.body.amount);
    if (!amount) return res.status(400).json({ success: false, message: 'Valid amount required' });
    const phoneError = requirePhone('add_money', phone);
    if (phoneError) return res.status(400).json({ success: false, message: phoneError });
    const provider = await currentProvider();
    const { transaction, paymentUrl } = await provider.createPaymentIntent({ accountNo: req.user.accountNo, type: 'add_money', amount: Number(amount), phone, description: description?.trim(), idempotencyKey: req.idempotencyKey });
    await Notification.create({ accountNo: req.user.accountNo, title: 'Add Money Request Submitted', message: `Your request to add ৳${amount} is pending approval.`, type: 'transaction' });
    alertStaff(`New Add Money Request - ${req.user.accountNo}`, emailTemplates.adminRequestAlert('Add Money', req.user, `${detailRow('Amount', taka(amount))}${detailRow('Phone', esc(phone))}`));
    return res.status(201).json({ success: true, message: paymentUrl ? 'Redirecting to payment gateway' : 'Request submitted', data: transaction, paymentUrl });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/donation', authMiddleware, idempotencyMiddleware, async (req, res) => {
  try {
    const { description, phone } = req.body;
    const amount = parseAmount(req.body.amount);
    if (!amount) return res.status(400).json({ success: false, message: 'Valid amount required' });
    const phoneError = requirePhone('donation', phone);
    if (phoneError) return res.status(400).json({ success: false, message: phoneError });
    if (req.user.balance < amount) return res.status(400).json({ success: false, message: 'Insufficient balance' });
    const provider = await currentProvider();
    const { transaction, paymentUrl } = await provider.createPaymentIntent({ accountNo: req.user.accountNo, type: 'donation', amount: Number(amount), phone, description: description?.trim(), idempotencyKey: req.idempotencyKey });
    alertStaff(`New Donation Request - ${req.user.accountNo}`, emailTemplates.adminRequestAlert('Donation', req.user, `${detailRow('Amount', taka(amount))}`));
    return res.status(201).json({ success: true, message: paymentUrl ? 'Redirecting to payment gateway' : 'Donation request submitted', data: transaction, paymentUrl });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/transfer', authMiddleware, idempotencyMiddleware, async (req, res) => {
  try {
    const { description, phone } = req.body;
    const toAccountNo = String(req.body.toAccountNo || '').trim();
    const amount = parseAmount(req.body.amount);
    if (!amount) return res.status(400).json({ success: false, message: 'Valid amount required' });
    if (!toAccountNo) return res.status(400).json({ success: false, message: 'Recipient account number is required' });
    if (toAccountNo === req.user.accountNo) return res.status(400).json({ success: false, message: 'Cannot transfer to your own account' });
    const recipient = await User.findOne({ accountNo: toAccountNo });
    if (!recipient) return res.status(404).json({ success: false, message: 'Recipient account not found' });
    if (!recipient.isActive) return res.status(400).json({ success: false, message: 'Recipient account is inactive' });
    const phoneError = requirePhone('transfer', phone);
    if (phoneError) return res.status(400).json({ success: false, message: phoneError });
    if (req.user.balance < amount) return res.status(400).json({ success: false, message: 'Insufficient balance' });
    const provider = await currentProvider();
    const { transaction } = await provider.createPaymentIntent({ accountNo: req.user.accountNo, toAccountNo, type: 'transfer', amount: Number(amount), phone, description: description?.trim(), idempotencyKey: req.idempotencyKey });
    alertStaff(`New Transfer Request - ${req.user.accountNo}`, emailTemplates.adminRequestAlert('Transfer', req.user, `${detailRow('Amount', taka(amount))}${detailRow('To account', `${esc(toAccountNo)} (${esc(recipient.fullName)})`)}`));
    return res.status(201).json({ success: true, message: 'Transfer request submitted', data: transaction });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/withdraw', authMiddleware, idempotencyMiddleware, async (req, res) => {
  try {
    const { description, phone } = req.body;
    const amount = parseAmount(req.body.amount);
    if (!amount) return res.status(400).json({ success: false, message: 'Valid amount required' });
    const phoneError = requirePhone('withdraw', phone);
    if (phoneError) return res.status(400).json({ success: false, message: phoneError });
    if (req.user.balance < amount) return res.status(400).json({ success: false, message: 'Insufficient balance' });
    const provider = await currentProvider();
    const { transaction } = await provider.createPaymentIntent({ accountNo: req.user.accountNo, type: 'withdraw', amount: Number(amount), phone, description: description?.trim(), idempotencyKey: req.idempotencyKey });
    alertStaff(`New Withdrawal Request - ${req.user.accountNo}`, emailTemplates.adminRequestAlert('Withdrawal', req.user, `${detailRow('Amount', taka(amount))}`));
    return res.status(201).json({ success: true, message: 'Withdrawal request submitted', data: transaction });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/upload-proof/:transactionId', authMiddleware, upload.single('proof'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'Proof image is required' });
    const provider = await currentProvider();
    const result = await provider.verifyPayment({ accountNo: req.user.accountNo, transactionId: req.params.transactionId, file: req.file });
    if (!result.ok) return res.status(result.status).json({ success: false, message: result.message });
    return res.json({ success: true, message: 'Proof uploaded', proofUrl: result.transaction.proofUrl });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20, status, type, month, year } = req.query;
    const filter = { accountNo: req.user.accountNo };
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (month || year) {
      const y = parseInt(year) || new Date().getFullYear();
      if (month) { const m = parseInt(month); filter.createdAt = { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) }; }
      else { filter.createdAt = { $gte: new Date(y, 0, 1), $lt: new Date(y + 1, 0, 1) }; }
    }
    const lim = Math.min(200, Math.max(1, Number(limit) || 20));
    const pg = Math.max(1, Number(page) || 1);
    const transactions = await Transaction.find(filter).sort({ createdAt: -1 }).limit(lim).skip((pg - 1) * lim);
    const total = await Transaction.countDocuments(filter);
    return res.json({ success: true, data: transactions, total, page: pg });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/validate-account/:accountNo', authMiddleware, async (req, res) => {
  try {
    const user = await User.findOne({ accountNo: req.params.accountNo, isActive: true }).select('fullName accountNo');
    if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
    return res.json({ success: true, data: { fullName: user.fullName, accountNo: user.accountNo } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

profitLossRouter.get('/monthly', authMiddleware, async (req, res) => {
  try {
    const matchYear = parseInt(req.query.year) || new Date().getFullYear();
    const data = await Transaction.aggregate([
      { $match: { accountNo: req.user.accountNo, type: { $in: ['profit', 'loss'] }, status: 'approved', createdAt: { $gte: new Date(`${matchYear}-01-01`), $lt: new Date(`${matchYear + 1}-01-01`) } } },
      { $group: { _id: { month: { $month: '$createdAt' }, type: '$type' }, total: { $sum: '$amount' } } },
      { $sort: { '_id.month': 1 } }
    ]);
    const monthly = Array.from({ length: 12 }, (_, i) => {
      const month = i + 1;
      const profit = data.find(d => d._id.month === month && d._id.type === 'profit')?.total || 0;
      const loss = data.find(d => d._id.month === month && d._id.type === 'loss')?.total || 0;
      return { month, profit, loss, net: profit - loss };
    });
    return res.json({ success: true, data: monthly, year: matchYear });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export { profitLossRouter };
export default router;
