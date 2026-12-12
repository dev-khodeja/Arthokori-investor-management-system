export class PaymentProvider {
  async createPaymentIntent() {
    throw new Error('Not implemented');
  }

  async verifyPayment() {
    throw new Error('Not implemented');
  }

  async handleWebhook() {
    throw new Error('Not implemented');
  }

  async getStatus() {
    throw new Error('Not implemented');
  }
}

export default PaymentProvider;
