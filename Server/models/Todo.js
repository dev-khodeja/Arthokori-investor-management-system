import mongoose from 'mongoose';

const TodoSchema = new mongoose.Schema({
  accountNo: { type: String, required: true, index: true },
  ownerType: { type: String, enum: ['user', 'admin', 'accountant'], default: 'user' },
  task: { type: String, required: true, trim: true, maxlength: 500 },
  completed: { type: Boolean, default: false },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  dueDate: { type: Date, default: null },
}, { timestamps: true });

export const Todo = mongoose.models.Todo || mongoose.model('Todo', TodoSchema);

export default Todo;
