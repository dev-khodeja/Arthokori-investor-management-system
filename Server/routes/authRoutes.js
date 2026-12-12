import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { User } from '../models/User.js';
import { OTP } from '../models/OTP.js';
import { Notification } from '../models/Notification.js';
import { authMiddleware } from '../middleware/auth.js';
import { signupLimiter, loginLimiter, otpLimiter } from '../middleware/rateLimiters.js';
import { uploadAgreement } from '../config/cloudinary.js';
import { sendEmail, sendEmailInBackground, emailTemplates, notifyAdmin, esc, BRAND_NAME } from '../config/email.js';
import { generateToken, generateOTP } from '../utils/tokens.js';
import { isStrongPassword, isValidBDPhone, isValidEmail } from '../utils/validators.js';
import { generateAccountNo } from '../utils/accountNo.js';

const router = express.Router();

router.post('/signup', signupLimiter, async (req, res) => {
  try {
    const { fullName, email, phone, password } = req.body;
    if (!fullName || !email || !phone || !password)
      return res.status(400).json({ success: false, message: 'All fields are required' });
    if (!isValidEmail(email))
      return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
    if (!isValidBDPhone(phone))
      return res.status(400).json({ success: false, message: 'Please enter a valid Bangladeshi mobile number' });
    if (!isStrongPassword(password))
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character' });

    const emailExists = await User.findOne({ email: email.toLowerCase() });
    if (emailExists) return res.status(409).json({ success: false, message: 'Email already registered' });
    const phoneExists = await User.findOne({ phone });
    if (phoneExists) return res.status(409).json({ success: false, message: 'Phone number already registered' });

    const hashedPassword = await bcrypt.hash(password, 12);
    let user;
    // Retry if two signups grab the same account number at once
    for (let attempt = 0; attempt < 5 && !user; attempt++) {
      try {
        const nextNo = await generateAccountNo();
        user = await User.create({ fullName: fullName.trim(), email: email.toLowerCase().trim(), phone, password: hashedPassword, accountNo: nextNo });
      } catch (e) {
        if (e?.code === 11000 && e?.keyPattern?.accountNo) continue;
        if (e?.code === 11000) return res.status(409).json({ success: false, message: 'Email already registered' });
        throw e;
      }
    }
    if (!user) return res.status(503).json({ success: false, message: 'Please try again' });
    const accountNo = user.accountNo;
    const token = generateToken({ id: user._id, accountNo: user.accountNo, role: 'user' });

    sendEmailInBackground(user.email, `Welcome to ${BRAND_NAME}`, emailTemplates.welcome(user));
    notifyAdmin(`New investor account — ${user.fullName} (${accountNo})`, emailTemplates.newAccountAlert(user)).catch(() => {});
    await Notification.create({ accountNo: 'ADMIN', title: '🎉 New Investor Registered', message: `${user.fullName} (Account: ${accountNo}) has registered.`, type: 'info', sentBy: 'system' });

    return res.status(201).json({
      success: true, message: 'Account created successfully', token, accountNo, fullName: user.fullName, email: user.email
    });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/upload-agreement', authMiddleware, uploadAgreement.single('agreement'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'Agreement file required' });
    const fileType = req.file.mimetype === 'application/pdf' ? 'pdf' : 'image';
    await User.findOneAndUpdate({ _id: req.user._id }, {
      'investorAgreement.url': req.file.path,
      'investorAgreement.publicId': req.file.filename,
      'investorAgreement.uploadedAt': new Date(),
      'investorAgreement.fileType': fileType,
    });
    notifyAdmin(`Agreement uploaded — ${req.user.fullName} (${req.user.accountNo})`,
      emailTemplates.base(`<h2 style="color:#0b1a33;font-family:Georgia,serif;">Investor agreement uploaded</h2><p><strong>${esc(req.user.fullName)}</strong> (Account: ${esc(req.user.accountNo)}) has uploaded their investor agreement.</p><p><a href="${esc(req.file.path)}" style="color:#0b1a33;font-weight:600;">View agreement</a></p>`)).catch(() => {});
    return res.json({ success: true, message: 'Agreement uploaded successfully', agreementUrl: req.file.path });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) return res.status(401).json({ success: false, message: 'Invalid email or password' });
    if (!user.isActive) return res.status(403).json({ success: false, message: 'Account is deactivated. Contact support.' });
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Invalid email or password' });
    const token = generateToken({ id: user._id, accountNo: user.accountNo, role: 'user' });
    return res.json({
      success: true, message: 'Login successful', token, accountNo: user.accountNo, fullName: user.fullName, email: user.email, balance: user.balance, role: 'user'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/forgot-password', otpLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });
    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) return res.json({ success: true, message: 'If email exists, OTP has been sent' });
    await OTP.deleteMany({ email: normalizedEmail, purpose: 'password_reset' });
    const otp = generateOTP();
    const hashedOtp = await bcrypt.hash(otp, 10);
    await OTP.create({ email: normalizedEmail, otp: hashedOtp, expiresAt: new Date(Date.now() + 10 * 60 * 1000), purpose: 'password_reset' });
    const sent = await sendEmail(user.email, `${BRAND_NAME} — Password reset code`, emailTemplates.otp(user.fullName, otp, 'Password Reset'));
    if (!sent) return res.status(502).json({ success: false, message: 'Could not send the OTP email right now. Please try again in a moment.' });
    return res.json({ success: true, message: 'OTP sent to your email' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/verify-otp', otpLimiter, async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ success: false, message: 'Email and OTP required' });
    const otpRecord = await OTP.findOne({ email: email.toLowerCase().trim(), purpose: 'password_reset', isUsed: false, expiresAt: { $gt: new Date() } });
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
    const user = await User.findOne({ email: email.toLowerCase() });
    return res.json({ success: true, message: 'OTP verified', data: { token: resetToken, accountNo: user?.accountNo } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/verify-otp-login', otpLimiter, async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ success: false, message: 'Email and OTP required' });
    const otpRecord = await OTP.findOne({ email: email.toLowerCase().trim(), purpose: 'password_reset', isUsed: false, expiresAt: { $gt: new Date() } });
    if (!otpRecord) return res.status(400).json({ success: false, message: 'OTP expired or invalid' });
    const isMatch = await bcrypt.compare(otp, otpRecord.otp);
    if (!isMatch) {
      otpRecord.attempts = (otpRecord.attempts || 0) + 1;
      if (otpRecord.attempts >= 5) otpRecord.isUsed = true;
      await otpRecord.save();
      return res.status(400).json({ success: false, message: otpRecord.isUsed ? 'Too many wrong attempts. Request a new OTP.' : 'Incorrect OTP' });
    }
    otpRecord.isUsed = true;
    await otpRecord.save();
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const token = generateToken({ id: user._id, accountNo: user.accountNo, role: 'user' });
    return res.json({ success: true, message: 'Login successful via OTP', data: { token, accountNo: user.accountNo, fullName: user.fullName, email: user.email, balance: user.balance } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) return res.status(400).json({ success: false, message: 'Token and password required' });
    if (!isStrongPassword(newPassword)) return res.status(400).json({ success: false, message: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character' });
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const otpRecord = await OTP.findOne({ resetToken: hashedToken, isUsed: true, purpose: 'password_reset' });
    if (!otpRecord) return res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    const user = await User.findOne({ email: otpRecord.email.toLowerCase() });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();
    await OTP.deleteMany({ email: otpRecord.email.toLowerCase() });
    return res.json({ success: true, message: 'Password reset successfully' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/profile', authMiddleware, (req, res) => res.json({ success: true, data: req.user }));

export default router;
