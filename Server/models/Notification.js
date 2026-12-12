import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema({
  accountNo: { type: String, required: true, index: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['info', 'success', 'warning', 'transaction', 'message'], default: 'info' },
  isRead: { type: Boolean, default: false },
  sentBy: { type: String, default: 'system' },
}, { timestamps: true });

export const Notification = mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);

export default Notification;
