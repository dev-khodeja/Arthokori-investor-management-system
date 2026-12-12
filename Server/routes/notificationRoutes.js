import express from 'express';
import { Notification } from '../models/Notification.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await Notification.find({ accountNo: req.user.accountNo }).sort({ createdAt: -1 }).limit(50) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.put('/:id/read', authMiddleware, async (req, res) => {
  try { await Notification.findOneAndUpdate({ _id: req.params.id, accountNo: req.user.accountNo }, { isRead: true }); return res.json({ success: true }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.put('/read-all', authMiddleware, async (req, res) => {
  try { await Notification.updateMany({ accountNo: req.user.accountNo, isRead: false }, { isRead: true }); return res.json({ success: true }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
