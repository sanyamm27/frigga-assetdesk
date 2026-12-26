const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../src/models/User');
const connectDB = require('../src/config/db');
const { hashPassword } = require('../src/utils/passwordUtils');

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

/**
 * Validates bootstrap environment variables without exposing secret values.
 */
const validateBootstrapInput = ({ displayName, email, password } = {}) => {
  if (typeof displayName !== 'string' || !displayName.trim()) {
    throw new Error('BOOTSTRAP_ADMIN_NAME is required');
  }
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new Error('BOOTSTRAP_ADMIN_EMAIL must be a valid email address');
  }
  if (typeof password !== 'string' || !password) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD is required');
  }

  return {
    displayName: displayName.trim(),
    email: email.trim().toLowerCase(),
    password,
  };
};

/**
 * Creates the initial administrator account if no administrator exists yet.
 * Refuses to overwrite or create a second admin through bootstrap.
 */
const bootstrapAdmin = async ({ displayName, email, password }, { UserModel = User } = {}) => {
  const validated = validateBootstrapInput({ displayName, email, password });
  const passwordHash = await hashPassword(validated.password);

  const existingAdmin = await UserModel.exists({ role: 'admin' });
  if (existingAdmin) {
    throw new Error('An administrator account already exists; bootstrap aborted');
  }

  const admin = await UserModel.create({
    displayName: validated.displayName,
    email: validated.email,
    passwordHash,
    role: 'admin',
    isActive: true,
  });

  return {
    _id: admin._id.toString ? admin._id.toString() : admin._id,
    displayName: admin.displayName,
    email: admin.email,
    role: admin.role,
    isActive: admin.isActive,
  };
};

const runCli = async () => {
  if (process.env.ASSETDESK_TEST_ENV !== 'true') {
    dotenv.config({ path: path.resolve(__dirname, '../.env') });
  }

  try {
    if (process.env.ASSETDESK_TEST_ENV === 'true') {
      await connectDB.connectTestDB();
    } else {
      await connectDB();
    }

    const admin = await bootstrapAdmin({
      displayName: process.env.BOOTSTRAP_ADMIN_NAME,
      email: process.env.BOOTSTRAP_ADMIN_EMAIL,
      password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
    });

    console.log(`Initial administrator account created (${admin.email})`);
  } catch (error) {
    console.error(`Bootstrap failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
};

if (require.main === module) {
  runCli();
}

module.exports = {
  validateBootstrapInput,
  bootstrapAdmin,
};
