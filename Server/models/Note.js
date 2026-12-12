import mongoose from 'mongoose';

const NoteSchema = new mongoose.Schema({
  accountNo: { type: String, required: true, index: true },
  ownerType: { type: String, enum: ['user', 'admin', 'accountant'], default: 'user' },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  content: { type: String, required: true, maxlength: 10000 },
  reminderAt: { type: Date, default: null },
  reminderSent: { type: Boolean, default: false },
}, { timestamps: true });

export const Note = mongoose.models.Note || mongoose.model('Note', NoteSchema);

export default Note;
