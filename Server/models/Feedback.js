import mongoose from 'mongoose';

const FeedbackSchema = new mongoose.Schema({
  accountNo: { type: String, required: true },
  message: { type: String, required: true, maxlength: 2000 },
  reply: { type: String, default: null },
  repliedAt: { type: Date, default: null },
  repliedBy: { type: String, default: null },
}, { timestamps: true });

export const Feedback = mongoose.models.Feedback || mongoose.model('Feedback', FeedbackSchema);

export default Feedback;
