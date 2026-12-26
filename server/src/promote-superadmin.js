import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Account } from './models.js';

const configuredEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
const confirmedEmail = process.argv[2]?.trim().toLowerCase();
const initialPassword = process.env.SUPER_ADMIN_INITIAL_PASSWORD;

if (process.env.NODE_ENV !== 'production')
  throw new Error('Set NODE_ENV=production before running this production-only command.');
if (!process.env.MONGO_URI || !configuredEmail)
  throw new Error('MONGO_URI and SUPER_ADMIN_EMAIL must be set in server/.env.');
if (!initialPassword || initialPassword.length < 12)
  throw new Error('Set a private SUPER_ADMIN_INITIAL_PASSWORD of at least 12 characters in server/.env.');
if (!confirmedEmail || confirmedEmail !== configuredEmail)
  throw new Error('Pass the exact SUPER_ADMIN_EMAIL as the command argument to confirm the target.');

try {
  await mongoose.connect(process.env.MONGO_URI);
  const account = await Account.findOne({ email: configuredEmail }).select('_id roles activeRole');
  if (account) {
    await Account.updateOne(
      { _id: account.id },
      {
        $addToSet: { roles: 'super_admin' },
        $set: { activeRole: 'super_admin' },
        $inc: { tokenVersion: 1 },
      }
    );
    console.info('Configured account promoted to super admin; existing sessions were invalidated.');
  } else {
    // Pemilik dapat mengganti emailnya dari aplikasi; jangan membuat pemilik kedua.
    if (await Account.exists({ roles: 'super_admin' }))
      throw new Error('This store already has an owner with a different email.');
    const name = process.env.SUPER_ADMIN_NAME?.trim() || 'Administrator MejaServis';
    await Account.create({
      name,
      email: configuredEmail,
      passwordHash: await bcrypt.hash(initialPassword, 12),
      roles: ['customer', 'super_admin'],
      activeRole: 'super_admin',
    });
    console.info('Configured super admin account created. The password was not displayed.');
  }
} finally {
  await mongoose.disconnect();
}
