const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { recordAudit } = require('./auditService');

const signToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

const register = async ({ fullName, email, password, title, role }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'An account with this email address already exists.');
  }

  // Strictly prevent self-registration as Admin
  const assignedRole = role === 'Viewer' ? 'Viewer' : 'Engineer';
  const passwordHash = await User.hashPassword(password);

  const user = await User.create({
    fullName: fullName.trim(),
    email: normalizedEmail,
    passwordHash,
    title: title ? title.trim() : assignedRole === 'Viewer' ? 'Stakeholder / Viewer' : 'Software Engineer',
    role: assignedRole,
  });

  const token = signToken(user);

  await recordAudit({
    user,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user._id,
    description: `${user.fullName} (${user.email}) registered with role ${user.role}.`,
  });

  return { user: user.toJSON(), token };
};

const login = async ({ email, password }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }
  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact an administrator.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);

  await recordAudit({
    user,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id,
    description: `${user.fullName} signed in.`,
  });

  return { user: user.toJSON(), token };
};

const updateProfile = async (userId, updates) => {
  const allowed = {};
  if (updates.fullName !== undefined) allowed.fullName = updates.fullName.trim();
  if (updates.title !== undefined) allowed.title = updates.title.trim();

  const user = await User.findByIdAndUpdate(userId, allowed, {
    new: true,
    runValidators: true,
  });
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  await recordAudit({
    user,
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: user._id,
    description: `${user.fullName} updated their profile.`,
  });

  return user.toJSON();
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    throw new ApiError(401, 'Current password is incorrect.');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();

  await recordAudit({
    user,
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: user._id,
    description: `${user.fullName} changed their account password.`,
  });

  return { message: 'Password updated successfully.' };
};

module.exports = { register, login, updateProfile, changePassword, signToken };
