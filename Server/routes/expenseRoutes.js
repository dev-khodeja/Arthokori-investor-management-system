import express from 'express';
import { Expense } from '../models/Expense.js';
import { authMiddleware } from '../middleware/auth.js';
import { notifyAdminAndAccountants, emailTemplates, esc } from '../config/email.js';
import { EXPENSE_CATEGORIES } from '../config/constants.js';

const router = express.Router();

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { category, amount, description } = req.body;
    if (!category || !EXPENSE_CATEGORIES.includes(category)) return res.status(400).json({ success: false, message: `Category must be one of: ${EXPENSE_CATEGORIES.join(', ')}` });
    if (!(Number(amount) > 0)) return res.status(400).json({ success: false, message: 'Valid amount required' });
    const now = new Date();
    const expense = await Expense.create({ accountNo: req.user.accountNo, category, amount: Number(amount), description: description?.trim(), month: now.getMonth() + 1, year: now.getFullYear(), status: 'pending' });
    notifyAdminAndAccountants(`New expense request — ${req.user.accountNo}`, emailTemplates.adminRequestAlert('Expense', req.user, `<tr><td style="padding:10px 14px;background:#f7f1e3;font-weight:600;">Category</td><td style="padding:10px 14px;">${esc(category)}</td></tr><tr><td style="padding:10px 14px;background:#f7f1e3;font-weight:600;">Amount</td><td style="padding:10px 14px;">৳${Number(amount).toLocaleString('en-IN')}</td></tr>`)).catch(() => {});
    return res.status(201).json({ success: true, message: 'Expense submitted for approval', data: expense });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/', authMiddleware, async (req, res) => {
  try {
    const { month, year, status } = req.query;
    const filter = { accountNo: req.user.accountNo };
    if (month) filter.month = parseInt(month);
    if (year) filter.year = parseInt(year);
    if (status) filter.status = status;
    const expenses = await Expense.find(filter).sort({ createdAt: -1 });
    const monthlyAgg = await Expense.aggregate([
      { $match: { accountNo: req.user.accountNo, status: 'approved' } },
      { $group: { _id: { year: '$year', month: '$month', category: '$category' }, total: { $sum: '$amount' } } },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);
    return res.json({ success: true, data: expenses, monthlySummary: monthlyAgg });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/categories', authMiddleware, (req, res) => res.json({ success: true, data: EXPENSE_CATEGORIES }));

export default router;
