import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  email: {
    type: String, required: true, lowercase: true, trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email']
  },
  phone: {
    type: String, trim: true,
    match: [/^(?:\+8801|01)[3-9]\d{8}$/, 'Please enter a valid Bangladeshi phone number']
  },
  password: { type: String, required: true, minlength: 8 },
  accountNo: { type: String },
  balance: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
  pushSubscription: { type: Object, default: null },
  investorAgreement: {
    url: { type: String, default: null },
    publicId: { type: String, default: null },
    uploadedAt: { type: Date, default: null },
    fileType: { type: String, default: null },
  },
  settings: {
    emailNotifications: { type: Boolean, default: true },
    pushNotifications: { type: Boolean, default: true },
  },
}, { timestamps: true });

UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ accountNo: 1 }, { unique: true, partialFilterExpression: { accountNo: { $type: 'string' } } });

export const User = mongoose.models.User || mongoose.model('User', UserSchema);

export default User;
