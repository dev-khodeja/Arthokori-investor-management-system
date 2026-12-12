import { PaymentProvider } from './PaymentProvider.js';
import { Transaction } from '../../models/Transaction.js';
import { SystemSettings } from '../../models/SystemSettings.js';
import { applyTransactionApproval } from '../../utils/transactionEffects.js';

const GATEWAY_TYPES = new Set(['add_money']);

const sslBaseUrl = (sandbox) => sandbox ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com';
const serverUrl = () => process.env.SERVER_URL || 'http://localhost:5000';

export class SSLCommerzPaymentProvider extends PaymentProvider {
  constructor(settings) {
    super();
    this.settings = settings;
  }

  async createPaymentIntent({ accountNo, toAccountNo = null, type, amount, phone = null, description, idempotencyKey = null }) {
    const transaction = await Transaction.create({
      accountNo, toAccountNo, type, amount: Number(amount),
      phone, description: description?.trim(), status: 'pending', idempotencyKey,
    });

    if (!GATEWAY_TYPES.has(type)) {
      return { transaction, paymentUrl: null };
    }

    const org = this.settings;
    if (!org?.sslcommerzStoreId || !org?.sslcommerzStorePassword) {
      return { transaction, paymentUrl: null };
    }

    try {
      const tranId = transaction._id.toString();
      const body = new URLSearchParams({
        store_id: org.sslcommerzStoreId,
        store_passwd: org.sslcommerzStorePassword,
        total_amount: String(Number(amount)),
        currency: 'BDT',
        tran_id: tranId,
        success_url: `${serverUrl()}/api/payments/sslcommerz/success`,
        fail_url: `${serverUrl()}/api/payments/sslcommerz/fail`,
        cancel_url: `${serverUrl()}/api/payments/sslcommerz/cancel`,
        ipn_url: `${serverUrl()}/api/payments/sslcommerz/ipn`,
        shipping_method: 'NO',
        product_name: 'Add Money',
        product_category: 'Finance',
        product_profile: 'general',
        cus_name: accountNo,
        cus_email: 'no-reply@example.com',
        cus_add1: 'N/A',
        cus_city: 'Dhaka',
        cus_country: 'Bangladesh',
        cus_phone: phone || '01700000000',
      });

      const res = await fetch(`${sslBaseUrl(org.sslcommerzSandbox !== false)}/gwprocess/v4/api.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      const data = await res.json();

      if (data?.status === 'SUCCESS' && data?.GatewayPageURL) {
        return { transaction, paymentUrl: data.GatewayPageURL };
      }
      console.error('SSLCommerz init failed:', data?.failedreason || data);
      return { transaction, paymentUrl: null, gatewayError: data?.failedreason || 'Payment gateway unavailable' };
    } catch (err) {
      console.error('SSLCommerz init error:', err.message);
      return { transaction, paymentUrl: null, gatewayError: 'Payment gateway unavailable' };
    }
  }

  async verifyPayment() {
    return { ok: false, status: 400, message: 'Not applicable for gateway payments' };
  }

  async handleWebhook(req, res) {
    try {
      const { val_id: valId, tran_id: tranId } = req.body || {};
      if (!valId || !tranId) return res.status(400).json({ success: false, message: 'Missing val_id/tran_id' });

      const transaction = await Transaction.findById(tranId);
      if (!transaction) return res.status(404).json({ success: false, message: 'Transaction not found' });

      const org = await SystemSettings.get();
      if (!org?.sslcommerzStoreId || !org?.sslcommerzStorePassword) {
        return res.status(400).json({ success: false, message: 'Payment gateway not configured' });
      }

      const params = new URLSearchParams({
        val_id: valId, store_id: org.sslcommerzStoreId, store_passwd: org.sslcommerzStorePassword, format: 'json',
      });
      const verifyRes = await fetch(`${sslBaseUrl(org.sslcommerzSandbox !== false)}/validator/api/validationserverAPI.php?${params}`);
      const verifyData = await verifyRes.json();

      const validStatuses = ['VALID', 'VALIDATED'];
      if (!validStatuses.includes(verifyData?.status)) {
        return res.status(200).json({ success: false, message: 'Payment not valid, no action taken' });
      }
      if (Number(verifyData.amount) !== transaction.amount) {
        console.error(`SSLCommerz amount mismatch: expected ${transaction.amount}, got ${verifyData.amount} for tran_id ${tranId}`);
        return res.status(200).json({ success: false, message: 'Amount mismatch, no action taken' });
      }
      if (transaction.status !== 'pending') {
        return res.status(200).json({ success: true, message: 'Already processed' });
      }

      const result = await applyTransactionApproval({
        transaction, approvedByLabel: 'SSLCommerz Gateway', approvedByRole: 'system',
      });
      if (!result.ok) return res.status(200).json({ success: false, message: result.message });
      return res.status(200).json({ success: true, message: 'Payment confirmed and applied' });
    } catch (err) {
      console.error('SSLCommerz IPN error:', err.message);
      return res.status(500).json({ success: false, message: 'Server error' });
    }
  }

  async getStatus({ transactionId }) {
    return Transaction.findOne({ _id: transactionId });
  }
}

export default SSLCommerzPaymentProvider;
