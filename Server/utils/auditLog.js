import { AuditLog } from '../models/AuditLog.js';

export const createAuditLog = async (performedBy, role, action, targetAccountNo = null, details = {}) => {
  try {
    await AuditLog.create({ performedBy, role, action, targetAccountNo, details });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

export default createAuditLog;
