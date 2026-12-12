import express from 'express';
import { User } from '../models/User.js';
import { UserContact } from '../models/UserContact.js';
import { Message } from '../models/Message.js';
import { authMiddleware } from '../middleware/auth.js';
import { buildConversationId } from '../utils/conversation.js';

const router = express.Router();

router.post('/add', authMiddleware, async (req, res) => {
  try {
    const { accountNo } = req.body;
    if (!accountNo) return res.status(400).json({ success: false, message: 'Account number দরকার' });
    if (accountNo === req.user.accountNo) return res.status(400).json({ success: false, message: 'নিজেকে add করা যাবে না' });
    const target = await User.findOne({ accountNo, isActive: true }).select('fullName accountNo');
    if (!target) return res.status(404).json({ success: false, message: 'এই account number এ কেউ নেই' });
    const exists = await UserContact.findOne({ ownerAccountNo: req.user.accountNo, contactAccountNo: accountNo });
    if (exists) return res.status(409).json({ success: false, message: 'ইতোমধ্যে contact এ আছে' });
    await UserContact.create({ ownerAccountNo: req.user.accountNo, contactAccountNo: accountNo, contactName: target.fullName });
    return res.status(201).json({ success: true, message: `${target.fullName} কে contact এ add করা হয়েছে`, data: { accountNo: target.accountNo, fullName: target.fullName } });
  } catch (err) {
    console.error('Add contact error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/', authMiddleware, async (req, res) => {
  try {
    const contacts = await UserContact.find({ ownerAccountNo: req.user.accountNo }).sort({ addedAt: -1 });
    const enriched = await Promise.all(contacts.map(async (c) => {
      const convId = buildConversationId(req.user.accountNo, c.contactAccountNo);
      const lastMsg = await Message.findOne({ conversationId: convId }).sort({ createdAt: -1 }).select('message imageUrl createdAt senderId');
      const unreadCount = await Message.countDocuments({ conversationId: convId, recipientId: req.user.accountNo, isRead: false });
      return { accountNo: c.contactAccountNo, fullName: c.contactName, addedAt: c.addedAt, lastMessage: lastMsg || null, unreadCount };
    }));
    return res.json({ success: true, data: enriched });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.delete('/:accountNo', authMiddleware, async (req, res) => {
  try {
    await UserContact.findOneAndDelete({ ownerAccountNo: req.user.accountNo, contactAccountNo: req.params.accountNo });
    return res.json({ success: true, message: 'Contact remove হয়েছে' });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
