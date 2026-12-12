import mongoose from 'mongoose';

const MessageSchema = new mongoose.Schema({
  conversationId: { type: String, required: true, index: true },
  senderId:       { type: String, required: true },
  senderType:     { type: String, enum: ['user', 'admin', 'accountant'], required: true },
  senderName:     { type: String, required: true },
  recipientId:    { type: String, required: true },
  recipientType:  { type: String, enum: ['user', 'admin', 'accountant'], required: true },
  message:        { type: String, trim: true, maxlength: 5000 },
  imageUrl:       { type: String, default: null },
  imagePublicId:  { type: String, default: null },
  isRead:         { type: Boolean, default: false },
  readAt:         { type: Date, default: null },
}, { timestamps: true });

MessageSchema.index({ conversationId: 1, createdAt: 1 });
MessageSchema.index({ recipientId: 1, isRead: 1 });
MessageSchema.index({ senderId: 1 });

export const Message = mongoose.models.Message || mongoose.model('Message', MessageSchema);

export default Message;
