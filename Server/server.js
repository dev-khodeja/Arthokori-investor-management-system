import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import { createServer } from 'http';

import { connectDB } from './config/db.js';
import './config/cloudinary.js';
import './config/push.js';
import { verifyEmailTransport } from './config/email.js';

import { generalLimiter } from './middleware/rateLimiters.js';
import { initSockets } from './sockets/index.js';
import { startReminderCron } from './cron/reminders.js';

import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import userContactRoutes from './routes/userContactRoutes.js';
import transactionRoutes, { profitLossRouter } from './routes/transactionRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import noteRoutes, { adminNoteRouter } from './routes/noteRoutes.js';
import todoRoutes, { adminTodoRouter } from './routes/todoRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminNotificationRoutes from './routes/adminNotificationRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import adminFeedbackRoutes from './routes/adminFeedbackRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import adminMessageRoutes, { staffRouter } from './routes/adminMessageRoutes.js';
import pushRoutes, { adminPushRouter } from './routes/pushRoutes.js';
import adminAuthRoutes from './routes/adminAuthRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import adminUserRoutes from './routes/adminUserRoutes.js';
import adminTransactionRoutes from './routes/adminTransactionRoutes.js';
import adminExpenseRoutes from './routes/adminExpenseRoutes.js';
import adminProfitLossRoutes from './routes/adminProfitLossRoutes.js';
import adminAccountantRoutes from './routes/adminAccountantRoutes.js';
import auditLogRoutes from './routes/auditLogRoutes.js';
import organizationLedgerRoutes from './routes/organizationLedgerRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import paymentWebhookRoutes from './routes/paymentWebhookRoutes.js';

const app = express();
const httpServer = createServer(app);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const allowedOrigins = process.env.CLIENT_URLS
  ? process.env.CLIENT_URLS.split(',').map(url => url.trim())
  : ['http://localhost:5173', 'http://localhost:3000'];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) callback(null, true);
    else callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(mongoSanitize());

app.use('/api/', generalLimiter);

connectDB().then(() => verifyEmailTransport());

initSockets(httpServer, allowedOrigins);

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/contacts', userContactRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/profit-loss', profitLossRouter);
app.use('/api/expenses', expenseRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/admin/notes', adminNoteRouter);
app.use('/api/todos', todoRoutes);
app.use('/api/admin/todos', adminTodoRouter);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin/notifications', adminNotificationRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/admin/feedback', adminFeedbackRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/admin/messages', adminMessageRoutes);
app.use('/api/admin/staff', staffRouter);
app.use('/api/push', pushRoutes);
app.use('/api/admin/push', adminPushRouter);
app.use('/api', adminAuthRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin/users', adminUserRoutes);
app.use('/api/admin/transactions', adminTransactionRoutes);
app.use('/api/admin/expenses', adminExpenseRoutes);
app.use('/api/admin/profit-loss', adminProfitLossRoutes);
app.use('/api/admin/accountants', adminAccountantRoutes);
app.use('/api/admin/audit-logs', auditLogRoutes);
app.use('/api/admin/organization', organizationLedgerRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/payments/sslcommerz', paymentWebhookRoutes);

startReminderCron();

app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok' }));

// Express needs all 4 args to treat this as an error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  if (err.message?.includes('CORS')) return res.status(403).json({ success: false, message: 'CORS error: Origin not allowed' });
  if (err.message?.includes('Invalid file type')) return res.status(400).json({ success: false, message: err.message });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ success: false, message: 'File is too large' });
  if (err.name === 'CastError') return res.status(400).json({ success: false, message: 'Invalid id' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ success: false, message: 'Invalid JSON body' });
  return res.status(500).json({ success: false, message: 'Internal server error' });
});

app.use((req, res) => {
  return res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`✅ Arthokori Server running on port ${PORT}`);
  console.log(`⚡ Socket.io ready`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;
