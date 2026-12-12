import express from 'express';
import { Transaction } from '../models/Transaction.js';
import { User } from '../models/User.js';
import { SystemSettings } from '../models/SystemSettings.js';
import { adminOnlyMiddleware } from '../middleware/auth.js';
import { createAuditLog } from '../utils/auditLog.js';

const router = express.Router();

const paymentView = (s) => ({
  paymentProvider: s.paymentProvider,
  sslcommerzStoreId: s.sslcommerzStoreId,
  sslcommerzSandbox: s.sslcommerzSandbox,
  sslcommerzStorePasswordSet: !!s.sslcommerzStorePassword,
});

router.get('/payment-settings', adminOnlyMiddleware, async (req, res) => {
  try {
    return res.json({ success: true, data: paymentView(await SystemSettings.get()) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.put('/payment-settings', adminOnlyMiddleware, async (req, res) => {
  try {
    const { paymentProvider, sslcommerzStoreId, sslcommerzStorePassword, sslcommerzSandbox } = req.body;
    const updates = {};
    if (paymentProvider !== undefined) {
      if (!['manual', 'sslcommerz'].includes(paymentProvider)) {
        return res.status(400).json({ success: false, message: 'Invalid paymentProvider' });
      }
      updates.paymentProvider = paymentProvider;
    }
    if (sslcommerzStoreId !== undefined) updates.sslcommerzStoreId = String(sslcommerzStoreId).trim() || null;
    if (sslcommerzStorePassword) updates.sslcommerzStorePassword = sslcommerzStorePassword;
    if (sslcommerzSandbox !== undefined) updates.sslcommerzSandbox = !!sslcommerzSandbox;

    const updated = await SystemSettings.patch({ $set: updates });
    await createAuditLog(req.admin.email, req.admin.role, 'Payment settings updated', null, { paymentProvider: updated.paymentProvider });
    return res.json({ success: true, message: 'Payment settings updated', data: paymentView(updated) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.delete('/donations/:transactionId', adminOnlyMiddleware, async (req, res) => {
  try {
    const donation = await Transaction.findOneAndUpdate(
      { _id: req.params.transactionId, type: 'donation', status: 'approved', voided: { $ne: true } },
      { $set: { voided: true, voidedAt: new Date(), voidedBy: req.admin.email } },
      { new: true }
    );
    if (!donation) return res.status(404).json({ success: false, message: 'Donation not found' });

    const settings = await SystemSettings.get();
    const dec = Math.min(donation.amount, settings.donationBalance || 0);
    await SystemSettings.patch({ $inc: { donationBalance: -dec } });
    if (donation.balanceDeducted) {
      await User.updateOne({ accountNo: donation.accountNo }, { $inc: { balance: donation.amount } });
    }

    await createAuditLog(req.admin.email, req.admin.role, 'Donation voided', donation.accountNo, { transactionId: donation._id, amount: donation.amount });
    return res.json({ success: true, message: donation.balanceDeducted ? 'Donation voided and refunded to investor' : 'Donation voided and ledger updated', data: donation });
  } catch (err) {
    console.error('Void donation error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/donations', adminOnlyMiddleware, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const filter = { type: 'donation', status: 'approved', voided: { $ne: true } };
    const donations = await Transaction.find(filter).sort({ createdAt: -1 }).limit(limit).skip((page - 1) * limit);
    return res.json({ success: true, data: donations, total: await Transaction.countDocuments(filter) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/ledger-summary', adminOnlyMiddleware, async (req, res) => {
  try {
    const s = await SystemSettings.get();
    return res.json({ success: true, data: { donationBalance: s.donationBalance, donationLifetimeTotal: s.donationLifetimeTotal } });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
