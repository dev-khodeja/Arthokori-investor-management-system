import { Transaction } from '../models/Transaction.js';
export const idempotencyMiddleware = async (req, res, next) => {
  // Same key twice (double click / retry) returns the first transaction
  const key = req.headers['idempotency-key'];
  if (!key) return next();
  const existing = await Transaction.findOne({ idempotencyKey: key });
  if (existing) return res.status(200).json({ success: true, message: 'Duplicate request', data: existing });
  req.idempotencyKey = key;
  next();
};

export default idempotencyMiddleware;
