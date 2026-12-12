import mongoose from 'mongoose';

const AuditLogSchema = new mongoose.Schema({
  performedBy: { type: String, required: true },
  role: { type: String },
  action: { type: String, required: true },
  targetAccountNo: { type: String, default: null },
  details: { type: Object, default: {} },
}, { timestamps: true });

export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema);

export default AuditLog;
