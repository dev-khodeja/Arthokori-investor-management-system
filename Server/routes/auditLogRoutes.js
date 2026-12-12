import express from 'express';
import { AuditLog } from '../models/AuditLog.js';
import { adminOnlyMiddleware } from '../middleware/auth.js';
const router = express.Router();

router.get('/', adminOnlyMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const filter = {};
    const logs = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(Number(limit)).skip((Number(page) - 1) * Number(limit));
    return res.json({ success: true, data: logs, total: await AuditLog.countDocuments(filter) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
