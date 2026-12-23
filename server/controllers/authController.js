const authService = require('../services/authService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  sendSuccess(res, 201, 'Account registered successfully.', result);
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  sendSuccess(res, 200, 'Signed in successfully.', result);
});

const logout = asyncHandler(async (_req, res) => {
  // Stateless JWT logout: client discards token.
  sendSuccess(res, 200, 'Signed out successfully.', null);
});

const getMe = asyncHandler(async (req, res) => {
  sendSuccess(res, 200, 'Current user retrieved.', { user: req.user.toJSON() });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user._id, req.body);
  sendSuccess(res, 200, 'Profile updated successfully.', { user });
});

const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(req.user._id, req.body);
  sendSuccess(res, 200, result.message, null);
});

module.exports = { register, login, logout, getMe, updateProfile, changePassword };
