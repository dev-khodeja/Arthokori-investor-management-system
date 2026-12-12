import express from 'express';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import { Message } from '../models/Message.js';
import { GroupMessage } from '../models/GroupMessage.js';
import { Notification } from '../models/Notification.js';
import { accountantOrAdminMiddleware, requirePermission } from '../middleware/auth.js';
import { uploadMessageImage } from '../config/cloudinary.js';
import { buildConversationId } from '../utils/conversation.js';
import { sendMessageEmailNotification, sendGroupMessageEmailNotification } from '../config/email.js';
import { emitToUser, emitToGroup, emitToConv } from '../sockets/index.js';

const router = express.Router();
const staffRouter = express.Router();

staffRouter.get('/', accountantOrAdminMiddleware, requirePermission('messaging'), async (req, res) => {
  try {
    const me = req.admin.email;
    const staff = await Admin.find({ isActive: true, role: { $in: ['admin', 'accountant'] } })
      .select('name email role')
      .sort({ role: 1, name: 1 });
    const data = staff
      .filter(s => s.email !== me)
      .map(s => ({ id: s.email, name: s.name, role: s.role }));
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

staffRouter.get('/list-for-chat', accountantOrAdminMiddleware, requirePermission('messaging'), async (req, res) => {
  try {
    const staff = await Admin.find({ isActive: true, email: { $ne: req.admin.email } }).select('name email role');
    return res.json({ success: true, data: staff });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/send', accountantOrAdminMiddleware, requirePermission('messaging'),uploadMessageImage.single('image'), async (req, res) => {
  try {
    const { message, recipientId, recipientType } = req.body;
    if (!recipientId || !recipientType) return res.status(400).json({ success: false, message: 'recipientId ও recipientType দরকার' });
    if (!message && !req.file) return res.status(400).json({ success: false, message: 'Message বা image দরকার' });

    if (recipientType === 'user') {
      const u = await User.findOne({ accountNo: recipientId, isActive: true });
      if (!u) return res.status(404).json({ success: false, message: 'User পাওয়া যায়নি' });
    } else if (['admin', 'accountant'].includes(recipientType)) {
      const a = await Admin.findOne({ email: recipientId, role: recipientType, isActive: true });
      if (!a) return res.status(404).json({ success: false, message: `${recipientType} পাওয়া যায়নি` });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid recipientType' });
    }

    const conversationId = buildConversationId(req.admin.email, recipientId);
    const msg = await Message.create({
      conversationId,
      senderId:      req.admin.email,
      senderType:    req.admin.role,
      senderName:    req.admin.name,
      recipientId,
      recipientType,
      message:       message?.trim() || null,
      imageUrl:      req.file?.path || null,
      imagePublicId: req.file?.filename || null,
    });

    emitToUser(recipientId, 'new_message', msg);
    emitToConv(conversationId, 'new_message', msg);

    const preview = message?.slice(0, 100) || '[Image পাঠিয়েছে]';
    sendMessageEmailNotification(recipientId, recipientType, req.admin.name, req.admin.role, preview);

    if (recipientType === 'user') {
      Notification.create({ accountNo: recipientId, title: `💬 ${req.admin.name} (${req.admin.role}) message করেছে`, message: preview, type: 'message', sentBy: req.admin.email }).catch(() => {});
    }

    return res.status(201).json({ success: true, data: msg });
  } catch (err) {
    console.error('Admin send message error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/conversation/:recipientId', accountantOrAdminMiddleware, requirePermission('messaging'),async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const conversationId = buildConversationId(req.admin.email, req.params.recipientId);
    const messages = await Message.find({ conversationId }).sort({ createdAt: 1 }).limit(Number(limit)).skip((Number(page) - 1) * Number(limit));
    const total = await Message.countDocuments({ conversationId });
    await Message.updateMany({ conversationId, recipientId: req.admin.email, isRead: false }, { isRead: true, readAt: new Date() });
    emitToConv(conversationId, 'messages_read', { conversationId, readBy: req.admin.email });
    return res.json({ success: true, data: messages, total });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/inbox', accountantOrAdminMiddleware, requirePermission('messaging'),async (req, res) => {
  try {
    const myId = req.admin.email;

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

      const user = await User.findOne({ accountNo: otherPartyId }).select('fullName email accountNo');
      if (user) {
        name = user.fullName; email = user.email; role = 'user';
      } else {
        const admin = await Admin.findOne({ email: otherPartyId }).select('name email role');
        if (admin) { name = admin.name; email = admin.email; role = admin.role; }
      }
      return { conversationId: conv._id, otherPartyId, fullName: name, email, role, lastMessage: conv.lastMessage, unreadCount: conv.unreadCount };
    }));

    return res.json({ success: true, data: enriched });
  } catch (err) {
    console.error('Admin inbox error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/unread-count', accountantOrAdminMiddleware, requirePermission('messaging'),async (req, res) => {
  try { return res.json({ success: true, count: await Message.countDocuments({ recipientId: req.admin.email, isRead: false }) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.delete('/:id', accountantOrAdminMiddleware, requirePermission('messaging'),async (req, res) => {
  try {
    const msg = await Message.findOne({ _id: req.params.id });
    if (!msg) return res.status(404).json({ success: false, message: 'Message not found' });
    if (msg.senderId !== req.admin.email) return res.status(403).json({ success: false, message: 'You can only delete your own messages' });
    await Message.deleteOne({ _id: msg._id });
    emitToConv(msg.conversationId, 'message_deleted', { _id: msg._id, conversationId: msg.conversationId });
    emitToUser(msg.recipientId, 'message_deleted', { _id: msg._id, conversationId: msg.conversationId });
    emitToUser(req.admin.email, 'message_deleted', { _id: msg._id, conversationId: msg.conversationId });
    return res.json({ success: true, message: 'Message deleted' });
  } catch {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/group/send', accountantOrAdminMiddleware, requirePermission('messaging'),uploadMessageImage.single('image'), async (req, res) => {
  try {
    const { message } = req.body;
    if (!message && !req.file) return res.status(400).json({ success: false, message: 'Message বা image দরকার' });
    const msg = await GroupMessage.create({ senderId: req.admin.email, senderType: req.admin.role, senderName: req.admin.name, message: message?.trim() || null, imageUrl: req.file?.path || null, imagePublicId: req.file?.filename || null });
    emitToGroup('new_group_message', msg);
    const preview = msg.message?.slice(0, 250) || '[Image পাঠিয়েছে]';
    sendGroupMessageEmailNotification({ senderId: req.admin.email, senderType: req.admin.role, senderName: req.admin.name, preview });
    return res.status(201).json({ success: true, data: msg });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/group', accountantOrAdminMiddleware, requirePermission('messaging'),async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const filter = {};
    const msgs = await GroupMessage.find(filter).sort({ createdAt: -1 }).limit(Number(limit)).skip((Number(page) - 1) * Number(limit));
    return res.json({ success: true, data: msgs.reverse(), total: await GroupMessage.countDocuments(filter) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.delete('/group/:id', accountantOrAdminMiddleware, requirePermission('messaging'),async (req, res) => {
  try {
    const msg = await GroupMessage.findOne({ _id: req.params.id });
    if (!msg) return res.status(404).json({ success: false, message: 'Message not found' });
    if (msg.senderId !== req.admin.email) return res.status(403).json({ success: false, message: 'You can only delete your own messages' });
    await GroupMessage.deleteOne({ _id: msg._id });
    emitToGroup('group_message_deleted', { _id: msg._id });
    return res.json({ success: true, message: 'Message deleted' });
  } catch {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

export { staffRouter };
export default router;
