import nodemailer from 'nodemailer';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';

export const BRAND_NAME = process.env.APP_NAME || 'Arthokori';
const clientUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

const env = (k) => (process.env[k] || '').trim();
const smtpConfigured = () => !!(env('EMAIL_USER') && env('EMAIL_PASS'));

let smtpTransport = null;

const getSmtpTransport = () => {
  if (smtpTransport) return smtpTransport;
  const port = Number(env('SMTP_PORT') || 465);
  smtpTransport = nodemailer.createTransport({
    host: env('SMTP_HOST') || 'smtp.gmail.com',
    port,
    secure: env('SMTP_SECURE') ? env('SMTP_SECURE') === 'true' : port === 465,
    auth: { user: env('EMAIL_USER'), pass: env('EMAIL_PASS').replace(/\s+/g, '') },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  });
  return smtpTransport;
};

export const emailTransportName = () => (smtpConfigured() ? 'smtp' : null);

export const verifyEmailTransport = async () => {
  if (!smtpConfigured()) {
    console.error('❌ Email not configured — set EMAIL_USER + EMAIL_PASS (Gmail App Password) in Server/.env');
    return false;
  }
  try {
    await getSmtpTransport().verify();
    console.log(`✅ Email ready (smtp) — sending as ${env('EMAIL_USER')}`);
    return true;
  } catch (err) {
    console.error(`❌ Email (smtp) verification failed: ${err.message}`);
    if (/Invalid login|BadCredentials|535/i.test(err.message)) {
      console.error('   → Gmail rejected the login. EMAIL_PASS must be a Google App Password, not your account password.');
    }
    return false;
  }
};

export const sendEmail = async (to, subject, html, fromName = BRAND_NAME) => {
  if (!to) return false;
  if (!smtpConfigured()) {
    console.error(`❌ Email skipped (not configured): ${to} — ${subject}`);
    return false;
  }
  try {
    await getSmtpTransport().sendMail({
      from: { name: fromName || BRAND_NAME, address: env('EMAIL_USER') },
      to, subject, html,
    });
    console.log(`📧 Email sent to ${to} — ${subject}`);
    return true;
  } catch (err) {
    console.error(`❌ Email to ${to} failed (smtp): ${err.message}`);
    return false;
  }
};

export const sendEmailInBackground = (...args) => { sendEmail(...args).catch(() => {}); };

export const getAdminEmails = async () => {
  try {
    const admins = await Admin.find({ role: 'admin', isActive: true }).select('email');
    if (admins.length > 0) return admins.map(a => a.email);
  } catch {}
  return env('ADMIN_EMAIL') ? [env('ADMIN_EMAIL')] : [];
};

export const notifyAdmin = async (subject, html) => {
  const emails = await getAdminEmails();
  await Promise.all(emails.map(email => sendEmail(email, subject, html)));
};

export const getAccountantEmails = async () => {
  try {
    const accs = await Admin.find({ role: 'accountant', isActive: true }).select('email');
    return accs.map(a => a.email).filter(Boolean);
  } catch {
    return [];
  }
};

export const notifyAccountants = async (subject, html) => {
  const emails = await getAccountantEmails();
  await Promise.all(emails.map(email => sendEmail(email, subject, html)));
};

export const notifyAdminAndAccountants = async (subject, html) => {
  await Promise.all([notifyAdmin(subject, html), notifyAccountants(subject, html)]);
};

export const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const C = {
  navy: '#0b1a33', ink: '#1f2a3d', muted: '#6b7488', gold: '#c9a24b', goldSoft: '#f7f1e3',
  line: '#e7e2d6', green: '#127a5a', greenSoft: '#e8f5ef', red: '#b42318', redSoft: '#fdecea', amberSoft: '#fff7e6',
};

const money = (n) => `৳${Number(n || 0).toLocaleString('en-IN')}`;
const button = (href, label) => `<a href="${href}" style="display:inline-block;background:${C.navy};color:#fff;padding:12px 26px;border-radius:999px;text-decoration:none;font-weight:600;letter-spacing:.2px;margin-top:8px;">${label}</a>`;
const row = (k, v) => `<tr><td style="padding:10px 14px;background:${C.goldSoft};color:${C.ink};font-weight:600;width:38%;border-bottom:1px solid ${C.line};">${k}</td><td style="padding:10px 14px;color:${C.ink};border-bottom:1px solid ${C.line};">${v}</td></tr>`;
const table = (rows) => `<table style="width:100%;border-collapse:collapse;margin:18px 0;border:1px solid ${C.line};border-radius:10px;overflow:hidden;">${rows}</table>`;
const panel = (inner, tone = 'gold') => {
  const bg = { gold: C.goldSoft, green: C.greenSoft, red: C.redSoft, amber: C.amberSoft }[tone];
  const bar = { gold: C.gold, green: C.green, red: C.red, amber: '#d99a1e' }[tone];
  return `<div style="background:${bg};padding:18px 20px;border-radius:10px;border-left:4px solid ${bar};margin:18px 0;">${inner}</div>`;
};
const h2 = (text, color = C.navy) => `<h2 style="margin:0 0 14px;color:${color};font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:600;">${text}</h2>`;
const p = (text) => `<p style="margin:0 0 12px;color:${C.ink};line-height:1.6;">${text}</p>`;

export const emailTemplates = {
  base: (content) => `
    <div style="background:#f4f1ea;padding:28px 12px;font-family:'Segoe UI',Arial,sans-serif;">
      <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid ${C.line};">
        <div style="background:${C.navy};padding:26px 28px;">
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#fff;letter-spacing:.5px;">${esc(BRAND_NAME)}</div>
          <div style="color:${C.gold};font-size:12px;letter-spacing:2.5px;text-transform:uppercase;margin-top:4px;">Investor Management</div>
        </div>
        <div style="height:3px;background:linear-gradient(90deg,${C.gold},#e8cf8f,${C.gold});"></div>
        <div style="padding:30px 28px;">${content}</div>
        <div style="background:#faf8f3;padding:16px;text-align:center;font-size:12px;color:${C.muted};border-top:1px solid ${C.line};">
          &copy; ${new Date().getFullYear()} ${esc(BRAND_NAME)}. All rights reserved.
        </div>
      </div>
    </div>`,

  adminRequestAlert: (type, user, details) => emailTemplates.base(`
    ${h2(`New ${esc(type)} request`)}
    ${p('An investor has submitted a request that needs your review.')}
    ${table(row('Account No', esc(user.accountNo || 'N/A')) + row('Investor', esc(user.fullName || user.name || 'N/A')) + row('Request type', esc(type)) + details)}
    ${button(`${clientUrl()}/admin`, 'Open admin panel')}`),

  newAccountAlert: (user) => emailTemplates.base(`
    ${h2('New investor registered')}
    ${p('A new investor account has been created.')}
    ${table(
      row('Account No', `<span style="font-family:monospace;font-size:17px;color:${C.navy};">${esc(user.accountNo)}</span>`) +
      row('Full name', esc(user.fullName)) + row('Email', esc(user.email)) + row('Phone', esc(user.phone)) +
      row('Registered', new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })) +
      (user.agreementUrl ? row('Agreement', `<a href="${esc(user.agreementUrl)}" style="color:${C.navy};">View agreement</a>`) : '')
    )}
    ${button(`${clientUrl()}/admin`, 'Review in admin panel')}`),

  userApproved: (user, type, amount) => emailTemplates.base(`
    ${h2('Request approved', C.green)}
    ${p(`Hi ${esc(user.fullName)},`)}
    ${p(`Your <strong>${esc(String(type).replace(/_/g, ' '))}</strong> request has been <strong style="color:${C.green};">approved</strong>.`)}
    ${panel(`<div style="font-size:24px;font-weight:700;color:${C.green};">${money(amount)}</div><div style="color:${C.muted};margin-top:4px;">Amount processed</div>`, 'green')}
    ${button(`${clientUrl()}/dashboard`, 'View dashboard')}`),

  userRejected: (user, type, amount, reason) => emailTemplates.base(`
    ${h2('Request rejected', C.red)}
    ${p(`Hi ${esc(user.fullName)},`)}
    ${p(`Your <strong>${esc(String(type).replace(/_/g, ' '))}</strong> request was <strong style="color:${C.red};">not approved</strong>.`)}
    ${panel(`<p style="margin:0 0 6px;"><strong>Amount:</strong> ${money(amount)}</p><p style="margin:0;"><strong>Reason:</strong> ${esc(reason || 'No reason provided')}</p>`, 'red')}`),

  adminNotification: (user, title, message) => emailTemplates.base(`
    ${h2('Notification')}
    ${p(`Hi ${esc(user.fullName)},`)}
    ${panel(`<h3 style="margin:0 0 8px;color:${C.navy};">${esc(title)}</h3><p style="margin:0;color:${C.ink};white-space:pre-wrap;">${esc(message)}</p>`)}`),

  newMessage: (recipientName, senderName, senderRole, preview, loginUrl) => emailTemplates.base(`
    ${h2('You have a new message')}
    ${p(`Hi <strong>${esc(recipientName)}</strong>,`)}
    ${p(`<strong>${esc(senderName)}</strong> (${esc(senderRole)}) sent you a message.`)}
    ${panel(`<p style="margin:0;font-style:italic;color:${C.ink};">“${esc(preview)}”</p>`)}
    ${button(loginUrl, 'Open message')}`),

  profitLoss: (user, type, amount) => {
    const isProfit = type === 'profit';
    return emailTemplates.base(`
      ${h2(isProfit ? 'Profit credited' : 'Loss recorded', isProfit ? C.green : C.red)}
      ${p(`Hi ${esc(user.fullName)},`)}
      ${p(`Your account has been updated with a <strong>${esc(type)}</strong>.`)}
      ${panel(`<div style="font-size:24px;font-weight:700;color:${isProfit ? C.green : C.red};">${money(amount)}</div>`, isProfit ? 'green' : 'red')}`);
  },

  otp: (name, otp, purpose = 'Password Reset') => emailTemplates.base(`
    ${h2(esc(purpose))}
    ${p(`Hi ${esc(name)},`)}
    ${p(`Use this one-time code for your ${esc(purpose.toLowerCase())}:`)}
    <div style="background:${C.goldSoft};padding:26px;border-radius:12px;text-align:center;margin:18px 0;border:1px dashed ${C.gold};">
      <span style="font-size:36px;font-weight:700;letter-spacing:12px;color:${C.navy};font-family:monospace;">${esc(otp)}</span>
    </div>
    ${p('This code expires in <strong>10 minutes</strong>. Never share it with anyone.')}`),

  welcome: (user) => emailTemplates.base(`
    ${h2(`Welcome to ${esc(BRAND_NAME)}`)}
    ${p(`Hi ${esc(user.fullName)}, your investor account is ready.`)}
    ${table(
      row('Account No', `<span style="font-family:monospace;font-size:18px;color:${C.navy};">${esc(user.accountNo)}</span>`) +
      row('Email', esc(user.email)) + row('Phone', esc(user.phone))
    )}
    ${button(`${clientUrl()}/login`, 'Sign in')}`),

  reminder: (name, title, content) => emailTemplates.base(`
    ${h2('Reminder')}
    ${p(`Hi ${esc(name)},`)}
    ${panel(`<h3 style="margin:0 0 8px;color:${C.navy};">${esc(title)}</h3><p style="margin:0;white-space:pre-wrap;">${esc(content)}</p>`, 'amber')}`),

  feedbackReply: (user, reply) => emailTemplates.base(`
    ${h2('Reply to your feedback')}
    ${p(`Hi ${esc(user.fullName)},`)}
    ${panel(`<p style="margin:0;white-space:pre-wrap;">${esc(reply)}</p>`)}`),

  expenseApproved: (user, expense) => emailTemplates.base(`
    ${h2('Expense approved', C.green)}
    ${p(`Hi ${esc(user.fullName)},`)}
    ${panel(`<p style="margin:0 0 6px;"><strong>Category:</strong> ${esc(expense.category)}</p><p style="margin:0;"><strong>Amount:</strong> ${money(expense.amount)}</p>`, 'green')}`),

  expenseRejected: (user, expense, reason) => emailTemplates.base(`
    ${h2('Expense rejected', C.red)}
    ${p(`Hi ${esc(user.fullName)},`)}
    ${panel(`<p style="margin:0 0 6px;"><strong>Category:</strong> ${esc(expense.category)}</p><p style="margin:0 0 6px;"><strong>Amount:</strong> ${money(expense.amount)}</p><p style="margin:0;"><strong>Reason:</strong> ${esc(reason || 'No reason provided')}</p>`, 'red')}`),

  accountantWelcome: (name, email, password) => emailTemplates.base(`
    ${h2('Your accountant account')}
    ${p(`Hi ${esc(name)}, an accountant account has been created for you.`)}
    ${table(row('Email', esc(email)) + row('Temporary password', `<span style="font-family:monospace;">${esc(password)}</span>`))}
    ${p(`<span style="color:${C.red};">Please change this password after your first sign-in.</span>`)}
    ${button(`${clientUrl()}/accountant`, 'Accountant sign in')}`),

  groupMessage: (receiverName, senderName, senderType, preview, panelUrl) => emailTemplates.base(`
    ${h2('New group message')}
    ${p(`Hi <strong>${esc(receiverName)}</strong>,`)}
    ${panel(`<p style="margin:0 0 6px;"><strong>From:</strong> ${esc(senderName)} (${esc(senderType)})</p><p style="margin:0;white-space:pre-wrap;">${esc(preview)}</p>`)}
    ${button(panelUrl, 'Open chat')}`),
};

export const sendMessageEmailNotification = async (recipientId, recipientType, senderName, senderRole, preview) => {
  try {
    const base = clientUrl();
    if (recipientType === 'user') {
      const user = await User.findOne({ accountNo: recipientId }).select('email fullName settings');
      if (user && user.settings?.emailNotifications !== false) {
        await sendEmail(user.email, `New message from ${senderName} | ${BRAND_NAME}`,
          emailTemplates.newMessage(user.fullName, senderName, senderRole, preview, `${base}/dashboard`));
      }
    } else if (['admin', 'accountant'].includes(recipientType)) {
      const admin = await Admin.findOne({ email: recipientId }).select('email name role');
      if (admin) {
        const panelUrl = admin.role === 'accountant' ? `${base}/accountant/dashboard` : `${base}/admindashboard`;
        await sendEmail(admin.email, `New message from ${senderName} | ${BRAND_NAME}`,
          emailTemplates.newMessage(admin.name, senderName, senderRole, preview, panelUrl));
      }
    }
  } catch (err) {
    console.error('Message email error:', err.message);
  }
};

export const sendGroupMessageEmailNotification = async ({ senderId, senderType, senderName, preview }) => {
  try {
    const base = clientUrl();
    const subject = `Group message from ${senderName} | ${BRAND_NAME}`;
    const jobs = [];

    const users = await User.find({ isActive: true }).select('email fullName accountNo settings');
    for (const u of users) {
      if (senderType === 'user' && u.accountNo === senderId) continue;
      if (u.settings?.emailNotifications === false || !u.email) continue;
      jobs.push(sendEmail(u.email, subject, emailTemplates.groupMessage(u.fullName, senderName, senderType, preview, `${base}/dashboard`)));
    }

    const staff = await Admin.find({ isActive: true }).select('email name role');
    for (const s of staff) {
      if (senderType !== 'user' && s.email === senderId) continue;
      if (!s.email) continue;
      const panelUrl = s.role === 'accountant' ? `${base}/accountant/dashboard` : `${base}/admindashboard`;
      jobs.push(sendEmail(s.email, subject, emailTemplates.groupMessage(s.name, senderName, senderType, preview, panelUrl)));
    }
    await Promise.allSettled(jobs);
  } catch (err) {
    console.error('Group message email error:', err.message);
  }
};
