import mongoose from 'mongoose';
import * as models from '../models/index.js';
import { SystemSettings } from '../models/SystemSettings.js';

export const runStartupMigration = async () => {
  const db = mongoose.connection.db;
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map(c => c.name));

  if (existing.has('organizations')) {
    const orgs = await db.collection('organizations').find({}).toArray();
    if (orgs.length) {
      const primary = orgs.find(o => o.slug === 'default') || orgs[0];
      const donationBalance = orgs.reduce((s, o) => s + (o.donationBalance || 0), 0);
      const donationLifetimeTotal = orgs.reduce((s, o) => s + (o.donationLifetimeTotal || 0), 0);
      await SystemSettings.patch({
        $set: {
          donationBalance, donationLifetimeTotal,
          paymentProvider: primary.paymentProvider === 'sslcommerz' ? 'sslcommerz' : 'manual',
          sslcommerzStoreId: primary.sslcommerzStoreId || null,
          sslcommerzStorePassword: primary.sslcommerzStorePassword || null,
          sslcommerzSandbox: primary.sslcommerzSandbox !== false,
        },
      });
      console.log(`🔧 Migrated ledger/payment settings from ${orgs.length} organization(s)`);
    }
    await db.collection('organizations').drop().catch(() => {});
  }
  if (existing.has('sitecontents')) await db.collection('sitecontents').drop().catch(() => {});

  if (existing.has('admins')) {
    const r = await db.collection('admins').deleteMany({ role: 'superadmin' });
    if (r.deletedCount) console.log(`🔧 Removed ${r.deletedCount} super-admin account(s)`);
  }

  for (const name of existing) {
    if (name.startsWith('system.')) continue;
    const r = await db.collection(name).updateMany({ organizationId: { $exists: true } }, { $unset: { organizationId: '' } });
    if (r.modifiedCount) console.log(`🔧 ${name}: removed organizationId from ${r.modifiedCount} document(s)`);
  }

  for (const model of Object.values(models)) {
    try {
      await model.syncIndexes();
    } catch (err) {
      console.error(`⚠️  Index sync for ${model.modelName} failed: ${err.message}`);
      if (err.code === 11000) console.error('   → Duplicate values exist (e.g. the same email in two old organizations). Fix them, then restart.');
    }
  }
};

export default runStartupMigration;
