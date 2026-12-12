import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

import { Admin } from '../models/Admin.js';
import { isStrongPassword } from '../utils/validators.js';

dotenv.config();

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB');

  const existing = await Admin.findOne({ role: 'admin' });
  if (existing) {
    console.log('⚠️  An admin already exists:', existing.email);
    console.log('   To reset its password run: npm run reset-admin-password');
    process.exit(0);
  }

  const name = process.env.ADMIN_NAME || 'Administrator';
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = process.env.ADMIN_DEFAULT_PASSWORD || '';

  if (!email) { console.error('❌ Set ADMIN_EMAIL in Server/.env'); process.exit(1); }
  if (!isStrongPassword(password)) {
    console.error('❌ ADMIN_DEFAULT_PASSWORD must have 8+ chars with uppercase, lowercase, number and special character');
    process.exit(1);
  }

  const admin = await Admin.create({ name, email, password: await bcrypt.hash(password, 12), role: 'admin' });

  console.log('');
  console.log('✅ Admin created');
  console.log('   Name: ', admin.name);
  console.log('   Email:', admin.email);
  console.log('   Sign in at http://localhost:5173/adminlogin and change the password from Settings.');
  process.exit(0);
}

main().catch((err) => { console.error('❌ Error:', err.message); process.exit(1); });
