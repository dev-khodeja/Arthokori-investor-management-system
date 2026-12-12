import express from 'express';
import { Feedback } from '../models/Feedback.js';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { accountantOrAdminMiddleware, requirePermission } from '../middleware/auth.js';
import { sendEmail, emailTemplates, BRAND_NAME } from '../config/email.js';

const router = express.Router();

router.get('/', accountantOrAdminMiddleware, requirePermission('feedback'),async (req, res) => {
  try { return res.json({ success: true, data: await Feedback.find({}).sort({ createdAt: -1 }) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.put('/:id/reply', accountantOrAdminMiddleware, requirePermission('feedback'),async (req, res) => {
  try {
    const { reply } = req.body;
    if (!reply) return res.status(400).json({ success: false, message: 'Reply message required' });
    const feedback = await Feedback.findOneAndUpdate({ _id: req.params.id }, { reply, repliedAt: new Date(), repliedBy: req.admin.email }, { new: true });
    if (!feedback) return res.status(404).json({ success: false, message: 'Feedback not found' });
    await Notification.create({ accountNo: feedback.accountNo, title: '💬 Feedback Reply', message: 'Your feedback has been replied to.', type: 'info' });
    const user = await User.findOne({ accountNo: feedback.accountNo });
    if (user) await sendEmail(user.email, `${BRAND_NAME} — Reply to your feedback`, emailTemplates.feedbackReply(user, reply));
    return res.json({ success: true, message: 'Reply sent', data: feedback });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
