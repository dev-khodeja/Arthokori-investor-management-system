import express from 'express';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { adminMiddleware } from '../middleware/auth.js';
import { sendEmail, emailTemplates, BRAND_NAME } from '../config/email.js';
import { sendPushToUser } from '../utils/push.js';

const router = express.Router();

router.get('/inbox', adminMiddleware, async (req, res) => {
  try {
    const notifications = await Notification.find({ accountNo: 'ADMIN' }).sort({ createdAt: -1 }).limit(100);
    const unreadCount = await Notification.countDocuments({ accountNo: 'ADMIN', isRead: false });
    return res.json({ success: true, data: notifications, unreadCount });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.put('/inbox/:id/read', adminMiddleware, async (req, res) => {
  try { await Notification.findOneAndUpdate({ _id: req.params.id, accountNo: 'ADMIN' }, { isRead: true }); return res.json({ success: true }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.put('/inbox/read-all', adminMiddleware, async (req, res) => {
  try { await Notification.updateMany({ accountNo: 'ADMIN', isRead: false }, { isRead: true }); return res.json({ success: true }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.post('/send', adminMiddleware, async (req, res) => {
  try {
    const { toAccount, title, message, type = 'info' } = req.body;
    if (!title || !message) return res.status(400).json({ success: false, message: 'Title and message required' });
    if (toAccount === 'all') {
      const users = await User.find({ isActive: true }).select('accountNo email fullName settings');
      await Notification.insertMany(users.map(u => ({ accountNo: u.accountNo, title, message, type, sentBy: req.admin.email })));
      Promise.allSettled([
        ...users.filter(u => u.email && u.settings?.emailNotifications !== false)
          .map(u => sendEmail(u.email, `${BRAND_NAME} — ${title}`, emailTemplates.adminNotification(u, title, message))),
        ...users.map(u => sendPushToUser(u.accountNo, { title, body: message })),
      ]).catch(() => {});
      return res.json({ success: true, message: `Notification sent to ${users.length} users` });
    } else {
      const user = await User.findOne({ accountNo: toAccount });
      if (!user) return res.status(404).json({ success: false, message: 'User not found' });
      await Notification.create({ accountNo: toAccount, title, message, type, sentBy: req.admin.email });
      if (user.settings?.emailNotifications !== false) sendEmail(user.email, `${BRAND_NAME} — ${title}`, emailTemplates.adminNotification(user, title, message)).catch(() => {});
      sendPushToUser(toAccount, { title, body: message }).catch(() => {});
      return res.json({ success: true, message: 'Notification sent' });
    }
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/history', adminMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await Notification.find({ accountNo: { $ne: 'ADMIN' } }).sort({ createdAt: -1 }).limit(100) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
