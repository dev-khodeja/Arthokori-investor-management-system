import express from 'express';
import { Transaction } from '../models/Transaction.js';
import { SystemSettings } from '../models/SystemSettings.js';
import { getPaymentProvider } from '../services/payments/index.js';

const router = express.Router();
const clientUrl = () => process.env.CLIENT_URL || 'http://localhost:5173';

router.use(express.urlencoded({ extended: true }));

router.post('/ipn', async (req, res) => {
  try {
    const { tran_id: tranId } = req.body || {};
    const transaction = tranId ? await Transaction.findById(tranId) : null;
    if (!transaction) return res.status(404).json({ success: false, message: 'Transaction not found' });
    const provider = getPaymentProvider(await SystemSettings.get());
    return provider.handleWebhook(req, res);
  } catch (err) {
    console.error('Payment IPN error:', err.message);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/success', (req, res) => res.redirect(`${clientUrl()}/dashboard?payment=success`));
router.get('/success', (req, res) => res.redirect(`${clientUrl()}/dashboard?payment=success`));
router.post('/fail', (req, res) => res.redirect(`${clientUrl()}/dashboard?payment=failed`));
router.get('/fail', (req, res) => res.redirect(`${clientUrl()}/dashboard?payment=failed`));
router.post('/cancel', (req, res) => res.redirect(`${clientUrl()}/dashboard?payment=cancelled`));
router.get('/cancel', (req, res) => res.redirect(`${clientUrl()}/dashboard?payment=cancelled`));

export default router;
