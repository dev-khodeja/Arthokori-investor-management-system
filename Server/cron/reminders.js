import cron from 'node-cron';
import { Note } from '../models/Note.js';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import { sendEmail, emailTemplates, BRAND_NAME } from '../config/email.js';

export const startReminderCron = () => {
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const dueReminders = await Note.find({ reminderAt: { $lte: now, $ne: null }, reminderSent: false });
      for (const due of dueReminders) {
        // Mark as sent first so a reminder is never e-mailed twice
        const note = await Note.findOneAndUpdate({ _id: due._id, reminderSent: false }, { $set: { reminderSent: true } }, { new: true });
        if (!note) continue;
        let ownerEmail, ownerName;
        if (note.ownerType === 'user') {
          const user = await User.findOne({ accountNo: note.accountNo }).select('email fullName');
          ownerEmail = user?.email; ownerName = user?.fullName;
        } else {
          const admin = await Admin.findOne({ email: note.accountNo }).select('email name');
          ownerEmail = admin?.email; ownerName = admin?.name;
        }
        if (ownerEmail) {
          await sendEmail(ownerEmail, `${BRAND_NAME} reminder: ${note.title}`, emailTemplates.reminder(ownerName || 'User', note.title, note.content));
        }
      }
    } catch (err) {
      console.error('Reminder cron error:', err.message);
    }
  });
};

export default startReminderCron;
