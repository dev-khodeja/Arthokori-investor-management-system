import mongoose from 'mongoose';

const SystemSettingsSchema = new mongoose.Schema({
  _id: { type: String, default: 'system' },

  donationBalance:       { type: Number, default: 0, min: 0 },
  donationLifetimeTotal: { type: Number, default: 0, min: 0 },

  paymentProvider:         { type: String, enum: ['manual', 'sslcommerz'], default: 'manual' },
  sslcommerzStoreId:       { type: String, default: null },
  sslcommerzStorePassword: { type: String, default: null },
  sslcommerzSandbox:       { type: Boolean, default: true },
}, { timestamps: true, _id: false });

SystemSettingsSchema.statics.get = async function () {
  return this.findOneAndUpdate(
    { _id: 'system' },
    { $setOnInsert: { _id: 'system' } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

SystemSettingsSchema.statics.patch = async function (update) {
  return this.findOneAndUpdate({ _id: 'system' }, update, { upsert: true, new: true, setDefaultsOnInsert: true });
};

export const SystemSettings =
  mongoose.models.SystemSettings || mongoose.model('SystemSettings', SystemSettingsSchema);

export default SystemSettings;
