import express from 'express';
import bcrypt from 'bcryptjs';
import { Admin } from '../models/Admin.js';
import { adminOnlyMiddleware } from '../middleware/auth.js';
import { sendEmail, emailTemplates, BRAND_NAME } from '../config/email.js';
import { isValidEmail, isStrongPassword } from '../utils/validators.js';
import { createAuditLog } from '../utils/auditLog.js';

const router = express.Router();

const PERMISSION_KEYS = ['transactions', 'expenses', 'feedback', 'messaging', 'notesTodos'];

const pickPermissions = (input) => {
  if (!input || typeof input !== 'object') return undefined;
  const out = {};
  for (const key of PERMISSION_KEYS) {
    if (typeof input[key] === 'boolean') out[key] = input[key];
  }
  return Object.keys(out).length ? out : undefined;
};

router.post('/create', adminOnlyMiddleware, async (req, res) => {
  try {
    const { name, email, password, permissions } = req.body;
    if (!name || !email || !password) return res.status(400).json({ success: false, message: 'Name, email, password required' });
    if (!isValidEmail(email)) return res.status(400).json({ success: false, message: 'Invalid email address' });
    if (!isStrongPassword(password)) return res.status(400).json({ success: false, message: 'Password not strong enough' });
    const exists = await Admin.findOne({ email: email.toLowerCase().trim() });
    if (exists) return res.status(409).json({ success: false, message: 'Email already exists' });
    const accountant = await Admin.create({
      name: name.trim(), email: email.toLowerCase().trim(),
      password: await bcrypt.hash(password, 12), role: 'accountant', createdBy: req.admin._id,
      ...(pickPermissions(permissions) ? { permissions: pickPermissions(permissions) } : {}),
    });
    const emailSent = await sendEmail(accountant.email, `${BRAND_NAME} — Your accountant account`, emailTemplates.accountantWelcome(accountant.name, accountant.email, password));
    await createAuditLog(req.admin.email, req.admin.role, 'Accountant created', null, { accountantEmail: email });
    return res.status(201).json({ success: true, message: emailSent ? 'Accountant created and credentials emailed' : 'Accountant created (credential email could not be sent — share the password manually)', emailSent, data: { id: accountant._id, name: accountant.name, email: accountant.email, role: accountant.role } });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.get('/', adminOnlyMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await Admin.find({ role: 'accountant' }).select('-password') }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.put('/:id/toggle-status', adminOnlyMiddleware, async (req, res) => {
  try {
    const accountant = await Admin.findOne({ _id: req.params.id });
    if (!accountant || accountant.role !== 'accountant') return res.status(404).json({ success: false, message: 'Accountant not found' });
    accountant.isActive = !accountant.isActive;
    await accountant.save();
    return res.json({ success: true, message: `Accountant ${accountant.isActive ? 'activated' : 'deactivated'}` });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.put('/:id/permissions', adminOnlyMiddleware, async (req, res) => {
  try {
    const patch = pickPermissions(req.body.permissions);
    if (!patch) return res.status(400).json({ success: false, message: 'A valid permissions object is required' });
    const accountant = await Admin.findOne({ _id: req.params.id, role: 'accountant' });
    if (!accountant) return res.status(404).json({ success: false, message: 'Accountant not found' });
    accountant.permissions = { ...accountant.permissions.toObject(), ...patch };
    await accountant.save();
    await createAuditLog(req.admin.email, req.admin.role, 'Accountant permissions updated', null, { accountantEmail: accountant.email, permissions: accountant.permissions });
    const { password, ...safe } = accountant.toObject();
    return res.json({ success: true, message: 'Permissions updated', data: safe });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.delete('/:id', adminOnlyMiddleware, async (req, res) => {
  try {
    const accountant = await Admin.findOneAndDelete({ _id: req.params.id, role: 'accountant' });
    if (!accountant) return res.status(404).json({ success: false, message: 'Accountant not found' });
    await createAuditLog(req.admin.email, req.admin.role, 'Accountant deleted', null, { accountantEmail: accountant.email });
    return res.json({ success: true, message: 'Accountant deleted' });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
