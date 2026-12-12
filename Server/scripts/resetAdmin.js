import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

import { Admin } from '../models/Admin.js';
import { isStrongPassword } from '../utils/validators.js';

dotenv.config();

async function resetAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    const filter = process.env.ADMIN_EMAIL_TO_RESET
      ? { email: process.env.ADMIN_EMAIL_TO_RESET.toLowerCase().trim() }
      : { role: 'admin' };

    const admin = await Admin.findOne(filter);
    if (!admin) {
      console.log('❌ No admin found. Run: node scripts/createAdmin.js first');
      process.exit(1);
    }

    const newPassword = process.env.ADMIN_RESET_PASSWORD || 'Admin@New123!';

    if (!isStrongPassword(newPassword)) {
      console.error('❌ New password is not strong enough!');
      process.exit(1);
    }

    admin.password = await bcrypt.hash(newPassword, 12);
    admin.isActive = true;
    await admin.save();

    console.log('✅ Admin password reset!');
    console.log('   Email:   ', admin.email);
    console.log('   Password:', newPassword);
    console.log('');
    console.log('   Change password after login via Settings panel!');

    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

resetAdmin();
