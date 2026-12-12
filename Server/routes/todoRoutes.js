import express from 'express';
import { Todo } from '../models/Todo.js';
import { authMiddleware, accountantOrAdminMiddleware, requirePermission } from '../middleware/auth.js';
const router = express.Router();
const adminTodoRouter = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await Todo.find({ accountNo: req.user.accountNo, ownerType: 'user' }).sort({ createdAt: -1 }) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { task, priority, dueDate } = req.body;
    if (!task) return res.status(400).json({ success: false, message: 'Task is required' });
    return res.status(201).json({ success: true, data: await Todo.create({ accountNo: req.user.accountNo, ownerType: 'user', task: task.trim(), priority: priority || 'medium', dueDate: dueDate || null }) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const todo = await Todo.findOneAndUpdate({ _id: req.params.id, accountNo: req.user.accountNo }, req.body, { new: true });
    if (!todo) return res.status(404).json({ success: false, message: 'Todo not found' });
    return res.json({ success: true, data: todo });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    await Todo.findOneAndDelete({ _id: req.params.id, accountNo: req.user.accountNo });
    return res.json({ success: true, message: 'Todo deleted' });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

adminTodoRouter.get('/', accountantOrAdminMiddleware, requirePermission('notesTodos'),async (req, res) => {
  try { return res.json({ success: true, data: await Todo.find({ accountNo: req.admin.email, ownerType: { $in: ['admin', 'accountant'] } }).sort({ createdAt: -1 }) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
adminTodoRouter.post('/', accountantOrAdminMiddleware, requirePermission('notesTodos'),async (req, res) => {
  try {
    const { task, priority, dueDate } = req.body;
    if (!task) return res.status(400).json({ success: false, message: 'Task is required' });
    return res.status(201).json({ success: true, data: await Todo.create({ accountNo: req.admin.email, ownerType: req.admin.role, task: task.trim(), priority: priority || 'medium', dueDate: dueDate || null }) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
adminTodoRouter.put('/:id', accountantOrAdminMiddleware, requirePermission('notesTodos'),async (req, res) => {
  try {
    const todo = await Todo.findOneAndUpdate({ _id: req.params.id, accountNo: req.admin.email }, req.body, { new: true });
    if (!todo) return res.status(404).json({ success: false, message: 'Todo not found' });
    return res.json({ success: true, data: todo });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
adminTodoRouter.delete('/:id', accountantOrAdminMiddleware, requirePermission('notesTodos'),async (req, res) => {
  try {
    await Todo.findOneAndDelete({ _id: req.params.id, accountNo: req.admin.email });
    return res.json({ success: true, message: 'Todo deleted' });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export { adminTodoRouter };
export default router;
