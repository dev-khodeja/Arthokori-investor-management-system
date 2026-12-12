import mongoose from 'mongoose';

const TransactionSchema = new mongoose.Schema({
  accountNo: { type: String, required: true, index: true },
  toAccountNo: { type: String, default: null },
  type: {
    type: String, required: true,
    enum: ['add_money', 'donation', 'transfer', 'withdraw', 'profit', 'loss', 'expense']
  },
  amount: { type: Number, required: true, min: 0 },
  phone: { type: String, default: null },
  description: { type: String, trim: true, maxlength: 500 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  rejectionReason: { type: String, trim: true },
  proofUrl: { type: String, default: null },
  proofPublicId: { type: String, default: null },
  idempotencyKey: { type: String, default: null },
  approvedBy: { type: String, default: null },
  expenseCategory: { type: String, default: null },
  expenseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Expense', default: null },
  balanceDeducted: { type: Boolean, default: false },
  voided: { type: Boolean, default: false },
  voidedAt: { type: Date, default: null },
  voidedBy: { type: String, default: null },
}, { timestamps: true });

TransactionSchema.index({ accountNo: 1, createdAt: -1 });
TransactionSchema.index({ status: 1 });
TransactionSchema.index({ type: 1 });
TransactionSchema.index({ createdAt: -1 });

TransactionSchema.index({ idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });

export const Transaction = mongoose.models.Transaction || mongoose.model('Transaction', TransactionSchema);

export default Transaction;
