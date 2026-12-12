import express from 'express';
import rateLimit from 'express-rate-limit';
import { sendEmail, emailTemplates, getAdminEmails, esc, BRAND_NAME } from '../config/email.js';
import { isValidEmail } from '../utils/validators.js';

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 8,
  message: { success: false, message: 'Too many messages. Please try again later.' },
  standardHeaders: true, legacyHeaders: false,
});

const row = (k, v) => `<tr><td style="padding:10px 14px;background:#f7f1e3;font-weight:600;width:32%;border-bottom:1px solid #e7e2d6;">${k}</td><td style="padding:10px 14px;border-bottom:1px solid #e7e2d6;white-space:pre-wrap;">${v}</td></tr>`;

router.post('/', contactLimiter, async (req, res) => {
  try {
    const name = String(req.body.name || '').trim().slice(0, 100);
    const phone = String(req.body.phone || '').trim().slice(0, 30);
    const email = String(req.body.email || '').trim().slice(0, 150);
    const message = String(req.body.message || '').trim().slice(0, 3000);

    if (!name) return res.status(400).json({ success: false, message: 'Name is required' });
    if (!phone && !email) return res.status(400).json({ success: false, message: 'Phone or email is required' });
    if (email && !isValidEmail(email)) return res.status(400).json({ success: false, message: 'Please enter a valid email' });

    const html = emailTemplates.base(`
      <h2 style="margin:0 0 14px;color:#0b1a33;font-family:Georgia,serif;">New enquiry from the website</h2>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e7e2d6;">
        ${row('Name', esc(name))}${row('Phone', esc(phone || '—'))}${row('Email', esc(email || '—'))}${row('Message', esc(message || '—'))}
        ${row('Received', new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' }))}
      </table>`);

    const recipients = await getAdminEmails();
    const results = await Promise.all(recipients.map(to => sendEmail(to, `New enquiry — ${name}`, html)));
    if (!results.some(Boolean)) {
      return res.status(502).json({ success: false, message: 'Message could not be delivered right now. Please try again later.' });
    }

    if (email) {
      sendEmail(email, `${BRAND_NAME} — We received your message`, emailTemplates.base(`
        <h2 style="margin:0 0 14px;color:#0b1a33;font-family:Georgia,serif;">Thank you, ${esc(name)}</h2>
        <p style="color:#1f2a3d;line-height:1.6;">We have received your message and our team will get back to you shortly.</p>
        <p style="color:#1f2a3d;margin-top:18px;">Regards,<br/><strong>${esc(BRAND_NAME)} team</strong></p>`)).catch(() => {});
    }

    return res.json({ success: true, message: 'Message sent successfully' });
  } catch (err) {
    console.error('Contact form error:', err.message);
    return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
});

export default router;
