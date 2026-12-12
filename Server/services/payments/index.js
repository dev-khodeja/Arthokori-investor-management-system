import { ManualProofPaymentProvider } from './ManualProofPaymentProvider.js';
import { SSLCommerzPaymentProvider } from './SSLCommerzPaymentProvider.js';

const manualProvider = new ManualProofPaymentProvider();

export const getPaymentProvider = (settings) => {
  const providerKey = settings?.paymentProvider || 'manual';
  switch (providerKey) {
    case 'sslcommerz':
      return new SSLCommerzPaymentProvider(settings);
    case 'manual':
    default:
      return manualProvider;
  }
};

export default getPaymentProvider;
