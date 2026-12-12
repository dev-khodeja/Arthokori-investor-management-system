import express from 'express';
import { Feedback } from '../models/Feedback.js';
import { authMiddleware } from '../middleware/auth.js';
import { notifyAdmin, emailTemplates, esc } from '../config/email.js';
const router = express.Router();

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !String(message).trim()) return res.status(400).json({ success: false, message: 'Message required' });
    const feedback = await Feedback.create({ accountNo: req.user.accountNo, message: String(message).trim() });
    notifyAdmin(`New feedback — ${req.user.accountNo}`, emailTemplates.adminRequestAlert('Feedback', req.user, `<tr><td style="padding:10px 14px;background:#f7f1e3;font-weight:600;">Message</td><td style="padding:10px 14px;">${esc(String(message).slice(0, 200))}</td></tr>`)).catch(() => {});
    return res.status(201).json({ success: true, data: feedback });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.get('/', authMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await Feedback.find({ accountNo: req.user.accountNo }).sort({ createdAt: -1 }) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
