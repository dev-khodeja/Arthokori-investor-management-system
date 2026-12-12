import express from 'express';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import { Message } from '../models/Message.js';
import { GroupMessage } from '../models/GroupMessage.js';
import { UserContact } from '../models/UserContact.js';
import { Notification } from '../models/Notification.js';
import { authMiddleware } from '../middleware/auth.js';
import { uploadMessageImage } from '../config/cloudinary.js';
import { buildConversationId } from '../utils/conversation.js';
import { sendMessageEmailNotification, sendGroupMessageEmailNotification } from '../config/email.js';
import { emitToUser, emitToGroup, emitToConv } from '../sockets/index.js';

const router = express.Router();

router.post('/send', authMiddleware, uploadMessageImage.single('image'), async (req, res) => {
  try {
    const { message, recipientId, recipientType } = req.body;
    if (!message && !req.file) return res.status(400).json({ success: false, message: 'Message বা image দরকার' });
    if (!recipientId || !recipientType) return res.status(400).json({ success: false, message: 'recipientId এবং recipientType দরকার' });

    if (recipientType === 'user') {
      const target = await User.findOne({ accountNo: recipientId, isActive: true });
      if (!target) return res.status(404).json({ success: false, message: 'User পাওয়া যায়নি' });
      const isContact = await UserContact.findOne({ ownerAccountNo: req.user.accountNo, contactAccountNo: recipientId });
      if (!isContact) return res.status(403).json({ success: false, message: 'প্রথমে এই user কে contact এ add করুন' });
    } else if (['admin', 'accountant'].includes(recipientType)) {
      const target = await Admin.findOne({ email: recipientId, role: recipientType, isActive: true });
      if (!target) return res.status(404).json({ success: false, message: `${recipientType} পাওয়া যায়নি` });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid recipientType' });
    }

    const conversationId = buildConversationId(req.user.accountNo, recipientId);
    const msg = await Message.create({
      conversationId,
      senderId:      req.user.accountNo,
      senderType:    'user',
      senderName:    req.user.fullName,
      recipientId,
      recipientType,
      message:       message?.trim() || null,
      imageUrl:      req.file?.path || null,
      imagePublicId: req.file?.filename || null,
    });

    emitToUser(recipientId, 'new_message', msg);
    emitToConv(conversationId, 'new_message', msg);

    const preview = message?.slice(0, 100) || '[Image পাঠিয়েছে]';
    sendMessageEmailNotification(recipientId, recipientType, req.user.fullName, 'Investor', preview);

    if (recipientType === 'user') {
      Notification.create({ accountNo: recipientId, title: `💬 ${req.user.fullName} message করেছে`, message: preview, type: 'message', sentBy: req.user.accountNo }).catch(() => {});
    } else {
      Notification.create({ accountNo: 'ADMIN', title: `💬 ${req.user.fullName} (${req.user.accountNo}) → ${recipientType} কে message করেছে`, message: preview, type: 'message', sentBy: req.user.accountNo }).catch(() => {});
    }

    return res.status(201).json({ success: true, message: 'Message পাঠানো হয়েছে', data: msg });
  } catch (err) {
    console.error('Send message error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/conversation/:recipientId', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const conversationId = buildConversationId(req.user.accountNo, req.params.recipientId);
    const messages = await Message.find({ conversationId }).sort({ createdAt: 1 }).limit(Number(limit)).skip((Number(page) - 1) * Number(limit));
    const total = await Message.countDocuments({ conversationId });
    await Message.updateMany({ conversationId, recipientId: req.user.accountNo, isRead: false }, { isRead: true, readAt: new Date() });
    emitToConv(conversationId, 'messages_read', { conversationId, readBy: req.user.accountNo });
    return res.json({ success: true, data: messages, total });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/inbox', authMiddleware, async (req, res) => {
  try {
    const myId = req.user.accountNo;
    const conversations = await Message.aggregate([
      { $match: { $or: [{ senderId: myId }, { recipientId: myId }] } },
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: '$conversationId',
          lastMessage: { $last: '$$ROOT' },
          unreadCount: {
            $sum: { $cond: [{ $and: [{ $eq: ['$isRead', false] }, { $eq: ['$recipientId', myId] }] }, 1, 0] }
          },
        },
      },
      { $sort: { 'lastMessage.createdAt': -1 } },
      { $limit: 100 },
    ]);

    const enriched = await Promise.all(conversations.map(async (conv) => {
      const parts = conv._id.split('__');
      const otherPartyId = parts.find(p => p !== myId) || parts[0];
      let name = otherPartyId, role = 'user', email = '';

      const otherUser = await User.findOne({ accountNo: otherPartyId }).select('fullName accountNo');
      if (otherUser) {
        name = otherUser.fullName; role = 'user';
      } else {
        const admin = await Admin.findOne({ email: otherPartyId }).select('name email role');
        if (admin) { name = admin.name; role = admin.role; email = admin.email; }
      }
      return { conversationId: conv._id, otherPartyId, fullName: name, role, email, lastMessage: conv.lastMessage, unreadCount: conv.unreadCount };
    }));

    return res.json({ success: true, data: enriched });
  } catch (err) {
    console.error('User inbox error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/unread-count', authMiddleware, async (req, res) => {
  try {
    const count = await Message.countDocuments({ recipientId: req.user.accountNo, isRead: false });
    return res.json({ success: true, count });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const msg = await Message.findOne({ _id: req.params.id });
    if (!msg) return res.status(404).json({ success: false, message: 'Message not found' });
    if (msg.senderId !== req.user.accountNo) return res.status(403).json({ success: false, message: 'You can only delete your own messages' });
    await Message.deleteOne({ _id: msg._id });
    emitToConv(msg.conversationId, 'message_deleted', { _id: msg._id, conversationId: msg.conversationId });
    emitToUser(msg.recipientId, 'message_deleted', { _id: msg._id, conversationId: msg.conversationId });
    emitToUser(req.user.accountNo, 'message_deleted', { _id: msg._id, conversationId: msg.conversationId });
    return res.json({ success: true, message: 'Message deleted' });
  } catch {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/group/send', authMiddleware, uploadMessageImage.single('image'), async (req, res) => {
  try {
    const { message } = req.body;
    if (!message && !req.file) return res.status(400).json({ success: false, message: 'Message বা image দরকার' });
    const msg = await GroupMessage.create({ senderId: req.user.accountNo, senderType: 'user', senderName: req.user.fullName, message: message?.trim() || null, imageUrl: req.file?.path || null, imagePublicId: req.file?.filename || null });
    emitToGroup('new_group_message', msg);
    const preview = msg.message?.slice(0, 250) || '[Image পাঠিয়েছে]';
    sendGroupMessageEmailNotification({ senderId: req.user.accountNo, senderType: 'user', senderName: req.user.fullName, preview });
    return res.status(201).json({ success: true, data: msg });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/group', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const me = await User.findById(req.user._id).select('createdAt');
    const createdAfter = me?.createdAt || new Date();
    const filter = { createdAt: { $gte: createdAfter } };
    const msgs = await GroupMessage.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit));
    const total = await GroupMessage.countDocuments(filter);
    return res.json({ success: true, data: msgs.reverse(), total });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.delete('/group/:id', authMiddleware, async (req, res) => {
  try {
    const msg = await GroupMessage.findOne({ _id: req.params.id });
    if (!msg) return res.status(404).json({ success: false, message: 'Message not found' });
    if (msg.senderId !== req.user.accountNo) return res.status(403).json({ success: false, message: 'You can only delete your own messages' });
    await GroupMessage.deleteOne({ _id: msg._id });
    emitToGroup('group_message_deleted', { _id: msg._id });
    return res.json({ success: true, message: 'Message deleted' });
  } catch {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

export default router;
