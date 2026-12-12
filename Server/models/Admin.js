import mongoose from 'mongoose';

const AdminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'accountant'], default: 'admin' },
  isActive: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  permissions: {
    transactions: { type: Boolean, default: true },
    expenses:     { type: Boolean, default: true },
    feedback:     { type: Boolean, default: true },
    messaging:    { type: Boolean, default: true },
    notesTodos:   { type: Boolean, default: true },
  },
}, { timestamps: true });

export const Admin = mongoose.models.Admin || mongoose.model('Admin', AdminSchema);

export default Admin;
