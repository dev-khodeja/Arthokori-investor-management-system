import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Admin } from '../models/Admin.js';
import { OTP } from '../models/OTP.js';
import { loginLimiter, otpLimiter } from '../middleware/rateLimiters.js';
import { sendEmail, emailTemplates, BRAND_NAME } from '../config/email.js';
import { generateToken, generateOTP } from '../utils/tokens.js';
import { isStrongPassword } from '../utils/validators.js';

const router = express.Router();

const staffPayload = (admin, token) => ({
  token, id: admin._id, name: admin.name, email: admin.email, role: admin.role,
  permissions: admin.permissions,
});

router.post('/adminlogin', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });
    const admin = await Admin.findOne({ email: email.toLowerCase().trim() });
    if (!admin) return res.status(401).json({ success: false, message: 'Invalid credentials' });
    if (!admin.isActive) return res.status(403).json({ success: false, message: 'Account deactivated.' });
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Invalid credentials' });
    const token = generateToken({ id: admin._id, role: admin.role });
    return res.json({ success: true, message: 'Login successful', data: staffPayload(admin, token) });
  } catch {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/accountant/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });
    const accountant = await Admin.findOne({ email: email.toLowerCase().trim(), role: 'accountant' });
    if (!accountant) return res.status(401).json({ success: false, message: 'Invalid credentials' });
    if (!accountant.isActive) return res.status(403).json({ success: false, message: 'Account deactivated' });
    const isMatch = await bcrypt.compare(password, accountant.password);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Invalid credentials' });
    const token = generateToken({ id: accountant._id, role: accountant.role });
    return res.json({ success: true, message: 'Login successful', data: staffPayload(accountant, token) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.post('/admin/forgot-password', otpLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });
    const normalizedEmail = email.toLowerCase().trim();
    const admin = await Admin.findOne({ email: normalizedEmail });
    if (!admin) return res.json({ success: true, message: 'If email exists, OTP has been sent' });
    await OTP.deleteMany({ email: normalizedEmail, purpose: 'admin_reset' });
    const otp = generateOTP();
    await OTP.create({ email: normalizedEmail, otp: await bcrypt.hash(otp, 10), expiresAt: new Date(Date.now() + 10 * 60 * 1000), purpose: 'admin_reset' });
    const sent = await sendEmail(admin.email, `${BRAND_NAME} — Staff password reset code`, emailTemplates.otp(admin.name, otp, 'Password Reset'));
    if (!sent) return res.status(502).json({ success: false, message: 'Could not send the OTP email right now. Please try again in a moment.' });
    return res.json({ success: true, message: 'OTP sent to your email' });
  } catch {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/admin/verify-otp', otpLimiter, async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ success: false, message: 'Email and OTP required' });
    const otpRecord = await OTP.findOne({ email: email.toLowerCase().trim(), purpose: 'admin_reset', isUsed: false, expiresAt: { $gt: new Date() } });
    if (!otpRecord) return res.status(400).json({ success: false, message: 'OTP expired or invalid' });
    const isMatch = await bcrypt.compare(otp, otpRecord.otp);
    if (!isMatch) {
      otpRecord.attempts = (otpRecord.attempts || 0) + 1;
      if (otpRecord.attempts >= 5) otpRecord.isUsed = true;
      await otpRecord.save();
      return res.status(400).json({ success: false, message: otpRecord.isUsed ? 'Too many wrong attempts. Request a new OTP.' : 'Incorrect OTP' });
    }
    const resetToken = crypto.randomBytes(32).toString('hex');
    otpRecord.isUsed = true;
    otpRecord.resetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    await otpRecord.save();
    return res.json({ success: true, message: 'OTP verified', data: { token: resetToken } });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

router.post('/admin/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) return res.status(400).json({ success: false, message: 'Token and password required' });
    if (!isStrongPassword(newPassword)) return res.status(400).json({ success: false, message: 'Password not strong enough' });
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const otpRecord = await OTP.findOne({ resetToken: hashedToken, isUsed: true, purpose: 'admin_reset' });
    if (!otpRecord) return res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    const admin = await Admin.findOne({ email: otpRecord.email.toLowerCase() });
    if (!admin) return res.status(404).json({ success: false, message: 'Admin not found' });
    admin.password = await bcrypt.hash(newPassword, 12);
    await admin.save();
    await OTP.deleteMany({ email: otpRecord.email, purpose: 'admin_reset' });
    return res.json({ success: true, message: 'Admin password reset successfully' });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export default router;
