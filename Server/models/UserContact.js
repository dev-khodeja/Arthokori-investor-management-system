import mongoose from 'mongoose';

const UserContactSchema = new mongoose.Schema({
  ownerAccountNo:   { type: String, required: true, index: true },
  contactAccountNo: { type: String, required: true },
  contactName:      { type: String, required: true },
  addedAt:          { type: Date, default: Date.now },
});
UserContactSchema.index({ ownerAccountNo: 1, contactAccountNo: 1 }, { unique: true });

export const UserContact = mongoose.models.UserContact || mongoose.model('UserContact', UserContactSchema);

export default UserContact;
