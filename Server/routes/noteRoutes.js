import express from 'express';
import { Note } from '../models/Note.js';
import { authMiddleware, accountantOrAdminMiddleware, requirePermission } from '../middleware/auth.js';
const router = express.Router();
const adminNoteRouter = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try { return res.json({ success: true, data: await Note.find({ accountNo: req.user.accountNo, ownerType: 'user' }).sort({ updatedAt: -1 }) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { title, content, reminderAt } = req.body;
    if (!title || !content) return res.status(400).json({ success: false, message: 'Title and content required' });
    return res.status(201).json({ success: true, data: await Note.create({ accountNo: req.user.accountNo, ownerType: 'user', title: title.trim(), content, reminderAt: reminderAt ? new Date(reminderAt) : null }) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { title, content, reminderAt } = req.body;
    const note = await Note.findOneAndUpdate({ _id: req.params.id, accountNo: req.user.accountNo }, { title: title?.trim(), content, reminderAt: reminderAt ? new Date(reminderAt) : null, reminderSent: false }, { new: true });
    if (!note) return res.status(404).json({ success: false, message: 'Note not found' });
    return res.json({ success: true, data: note });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const note = await Note.findOneAndDelete({ _id: req.params.id, accountNo: req.user.accountNo });
    if (!note) return res.status(404).json({ success: false, message: 'Note not found' });
    return res.json({ success: true, message: 'Note deleted' });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

adminNoteRouter.get('/', accountantOrAdminMiddleware, requirePermission('notesTodos'),async (req, res) => {
  try { return res.json({ success: true, data: await Note.find({ accountNo: req.admin.email, ownerType: { $in: ['admin', 'accountant'] } }).sort({ updatedAt: -1 }) }); }
  catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
adminNoteRouter.post('/', accountantOrAdminMiddleware, requirePermission('notesTodos'),async (req, res) => {
  try {
    const { title, content, reminderAt } = req.body;
    if (!title || !content) return res.status(400).json({ success: false, message: 'Title and content required' });
    return res.status(201).json({ success: true, data: await Note.create({ accountNo: req.admin.email, ownerType: req.admin.role, title: title.trim(), content, reminderAt: reminderAt ? new Date(reminderAt) : null }) });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
adminNoteRouter.put('/:id', accountantOrAdminMiddleware, requirePermission('notesTodos'),async (req, res) => {
  try {
    const { title, content, reminderAt } = req.body;
    const note = await Note.findOneAndUpdate({ _id: req.params.id, accountNo: req.admin.email }, { title: title?.trim(), content, reminderAt: reminderAt ? new Date(reminderAt) : null, reminderSent: false }, { new: true });
    if (!note) return res.status(404).json({ success: false, message: 'Note not found' });
    return res.json({ success: true, data: note });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});
adminNoteRouter.delete('/:id', accountantOrAdminMiddleware, requirePermission('notesTodos'),async (req, res) => {
  try {
    const note = await Note.findOneAndDelete({ _id: req.params.id, accountNo: req.admin.email });
    if (!note) return res.status(404).json({ success: false, message: 'Note not found' });
    return res.json({ success: true, message: 'Note deleted' });
  } catch { return res.status(500).json({ success: false, message: 'Server error' }); }
});

export { adminNoteRouter };
export default router;
