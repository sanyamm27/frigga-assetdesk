const User = require('../models/User');
const { createError } = require('../middleware/errorHandler');
const { hashPassword } = require('../utils/passwordUtils');
const { toSafeUser } = require('./authService');

const getAllUsers = async () => {
  const users = await User.find().sort({ createdAt: -1 });
  return users.map(toSafeUser);
};

const createUser = async ({ displayName, email, password, role, isActive }) => {
  const passwordHash = await hashPassword(password);

  const user = await User.create({
    displayName,
    email,
    passwordHash,
    ...(role !== undefined && { role }),
    ...(isActive !== undefined && { isActive }),
  });

  return toSafeUser(user);
};

const updateUser = async (id, data) => {
  const user = await User.findById(id);
  if (!user) {
    throw createError('User not found', 404);
  }

  const nextRole = data.role !== undefined ? data.role : user.role;
  const nextIsActive = data.isActive !== undefined ? data.isActive : user.isActive;
  const isCurrentlyActiveAdmin = user.role === 'admin' && user.isActive === true;
  const wouldRemoveActiveAdmin =
    isCurrentlyActiveAdmin && (nextRole !== 'admin' || nextIsActive === false);

  if (wouldRemoveActiveAdmin) {
    const otherActiveAdmins = await User.countDocuments({
      role: 'admin',
      isActive: true,
      _id: { $ne: user._id },
    });
    if (otherActiveAdmins === 0) {
      throw createError('Cannot disable or demote the last active administrator', 409);
    }
  }

  if (data.displayName !== undefined) {
    user.displayName = data.displayName;
  }
  if (data.role !== undefined) {
    user.role = data.role;
  }
  if (data.isActive !== undefined) {
    user.isActive = data.isActive;
  }
  if (data.password !== undefined) {
    user.passwordHash = await hashPassword(data.password);
  }

  await user.save();
  return toSafeUser(user);
};

module.exports = {
  getAllUsers,
  createUser,
  updateUser,
};
