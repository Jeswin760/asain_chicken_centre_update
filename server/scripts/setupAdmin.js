require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User } = require('../src/models');

const phone = process.env.ADMIN_PHONE || '';
const previousPhone = process.env.ADMIN_PREVIOUS_PHONE || '';
const password = process.env.ADMIN_PASSWORD || '';

async function setupAdmin() {
  if (!/^\d{10}$/.test(phone)) throw new Error('Set ADMIN_PHONE to a 10-digit phone number.');
  if (password.length < 8) throw new Error('Set ADMIN_PASSWORD to at least 8 characters.');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing.');

  await mongoose.connect(process.env.MONGODB_URI);
  const targetUser = await User.findOne({ phone });
  const previousUser = previousPhone && previousPhone !== phone
    ? await User.findOne({ phone: previousPhone })
    : null;

  if (targetUser && previousUser && String(targetUser._id) !== String(previousUser._id)) {
    throw new Error('Both phone numbers already belong to separate accounts. Resolve that duplicate before setup.');
  }

  const user = targetUser || previousUser || new User({ name: 'Store Admin' });
  user.phone = phone;
  user.role = 'admin';
  user.active = true;
  user.password = await bcrypt.hash(password, 12);
  await user.save();
  console.log('Admin account is ready. Sign in with ADMIN_PHONE and ADMIN_PASSWORD.');
}

setupAdmin()
  .catch(error => {
    console.error(`Admin setup failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect().catch(() => {}));
