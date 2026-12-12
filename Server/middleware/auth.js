import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import { verifyToken } from '../utils/tokens.js';

export const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer '))
    return res.status(401).json({ success: false, message: 'No token provided' });
  try {
    const decoded = verifyToken(authHeader.split(' ')[1]);
    if (decoded.role !== 'user')
      return res.status(401).json({ success: false, message: 'Invalid token type' });
    const user = await User.findById(decoded.id).select('-password');
    if (!user) return res.status(401).json({ success: false, message: 'User not found' });
    if (!user.isActive) return res.status(403).json({ success: false, message: 'Account is deactivated' });
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

export const adminMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer '))
    return res.status(401).json({ success: false, message: 'No token provided' });
  try {
    const decoded = verifyToken(authHeader.split(' ')[1]);
    if (!['admin', 'accountant'].includes(decoded.role))
      return res.status(401).json({ success: false, message: 'Invalid token type' });
    const admin = await Admin.findById(decoded.id).select('-password');
    if (!admin) return res.status(401).json({ success: false, message: 'Admin not found' });
    if (!admin.isActive) return res.status(403).json({ success: false, message: 'Account deactivated' });
    if (!['admin', 'accountant'].includes(admin.role))
      return res.status(403).json({ success: false, message: 'Access denied.' });
    req.admin = admin;
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

export const adminOnlyMiddleware = async (req, res, next) => {
  await adminMiddleware(req, res, () => {
    if (req.admin.role !== 'admin')
      return res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
    next();
  });
};

export const accountantOrAdminMiddleware = async (req, res, next) => {
  await adminMiddleware(req, res, () => {
    if (!['admin', 'accountant'].includes(req.admin.role))
      return res.status(403).json({ success: false, message: 'Access denied.' });
    next();
  });
};

export const requirePermission = (key) => (req, res, next) => {
  if (req.admin.role === 'admin') return next();
  if (req.admin.role === 'accountant') {
    if (req.admin.permissions?.[key] !== false) return next();
    return res.status(403).json({ success: false, message: 'You do not have permission to access this section' });
  }
  return res.status(403).json({ success: false, message: 'Access denied.' });
};
