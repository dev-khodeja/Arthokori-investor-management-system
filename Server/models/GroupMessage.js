import mongoose from 'mongoose';

const GroupMessageSchema = new mongoose.Schema({
  senderId:      { type: String, required: true },
  senderType:    { type: String, enum: ['user', 'admin', 'accountant'], required: true },
  senderName:    { type: String, required: true },
  message:       { type: String, trim: true, maxlength: 5000 },
  imageUrl:      { type: String, default: null },
  imagePublicId: { type: String, default: null },
}, { timestamps: true });

GroupMessageSchema.index({ createdAt: -1 });

export const GroupMessage = mongoose.models.GroupMessage || mongoose.model('GroupMessage', GroupMessageSchema);

export default GroupMessage;
