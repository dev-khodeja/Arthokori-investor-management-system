import mongoose from 'mongoose';
import { runStartupMigration } from './migrate.js';

export const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    console.log('✅ MongoDB connected');
  } catch (err) {
    console.error('❌ MongoDB error:', err.message);
    process.exit(1);
  }
  try {
    await runStartupMigration();
  } catch (err) {
    console.error('⚠️  Startup migration error:', err.message);
  }
};

export default connectDB;
