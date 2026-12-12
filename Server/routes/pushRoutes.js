import express from 'express';
import { User } from '../models/User.js';
import { authMiddleware, adminMiddleware, adminOnlyMiddleware } from '../middleware/auth.js';
import { sendPushToUser } from '../utils/push.js';

const router = express.Router();
const adminPushRouter = express.Router();

router.get('/vapid-public-key', (req, res) => res.json({ success: true, publicKey: process.env.VAPID_PUBLIC_KEY }));

router.post('/subscribe', authMiddleware, async (req, res) => {
  try {
    const { subscription } = req.body;
    if (!subscription) return res.status(400).json({ success: false, message: 'Subscription data required' });
    await User.findOneAndUpdate({ _id: req.user._id }, { pushSubscription: subscription });
    return res.json({ success: true, message: 'Push subscription saved' });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.post('/unsubscribe', authMiddleware, async (req, res) => {
  try { await User.findOneAndUpdate({ _id: req.user._id }, { pushSubscription: null }); return res.json({ success: true }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

adminPushRouter.get('/subscriptions', adminOnlyMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await User.find({ pushSubscription: { $ne: null } }).select('accountNo fullName') }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
adminPushRouter.post('/send/:accountNo', adminMiddleware, async (req, res) => {
  try { await sendPushToUser(req.params.accountNo, req.body); return res.json({ success: true }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
adminPushRouter.post('/send-all', adminMiddleware, async (req, res) => {
  try {
    const users = await User.find({ pushSubscription: { $ne: null }, isActive: true });
    await Promise.allSettled(users.map(u => sendPushToUser(u.accountNo, req.body)));
    return res.json({ success: true, message: `Push sent to ${users.length} users` });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export { adminPushRouter };
export default router;
