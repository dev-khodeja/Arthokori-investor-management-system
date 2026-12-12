import { PaymentProvider } from './PaymentProvider.js';
import { Transaction } from '../../models/Transaction.js';
import { cloudinary } from '../../config/cloudinary.js';

export class ManualProofPaymentProvider extends PaymentProvider {
  async createPaymentIntent({ accountNo, toAccountNo = null, type, amount, phone = null, description, idempotencyKey = null }) {
    const transaction = await Transaction.create({
      accountNo,
      toAccountNo,
      type,
      amount: Number(amount),
      phone,
      description: description?.trim(),
      status: 'pending',
      idempotencyKey,
    });
    return { transaction, paymentUrl: null };
  }

  async verifyPayment({ accountNo, transactionId, file }) {
    const transaction = await Transaction.findOne({ _id: transactionId, accountNo });
    if (!transaction) {
      return { ok: false, status: 404, message: 'Transaction not found' };
    }
    if (transaction.status !== 'pending') {
      return { ok: false, status: 400, message: 'Cannot upload proof for a processed transaction' };
    }
    if (transaction.proofPublicId) {
      try { await cloudinary.uploader.destroy(transaction.proofPublicId); } catch {}
    }
    transaction.proofUrl = file.path;
    transaction.proofPublicId = file.filename;
    await transaction.save();
    return { ok: true, transaction };
  }

  async handleWebhook(req, res) {
    return res.status(501).json({ success: false, message: 'Not implemented' });
  }

  async getStatus({ transactionId }) {
    return Transaction.findOne({ _id: transactionId });
  }
}

export default ManualProofPaymentProvider;
