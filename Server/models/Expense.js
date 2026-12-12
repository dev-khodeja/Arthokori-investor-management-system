import mongoose from 'mongoose';

const ExpenseSchema = new mongoose.Schema({
  accountNo: { type: String, required: true, index: true },
  category: {
    type: String, required: true,
    enum: ['food', 'transport', 'utilities', 'medical', 'education', 'entertainment', 'shopping', 'office', 'rent', 'other']
  },
  amount: { type: Number, required: true, min: 0 },
  description: { type: String, trim: true, maxlength: 500 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  rejectionReason: { type: String, trim: true },
  approvedBy: { type: String, default: null },
  month: { type: Number, required: true },
  year: { type: Number, required: true },
  transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction', default: null },
}, { timestamps: true });

ExpenseSchema.index({ accountNo: 1, year: 1, month: 1 });

export const Expense = mongoose.models.Expense || mongoose.model('Expense', ExpenseSchema);

export default Expense;
