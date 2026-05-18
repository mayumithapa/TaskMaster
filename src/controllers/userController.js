const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, bio, avatarUrl } = req.body;
  if (name !== undefined) req.user.name = name;
  if (bio !== undefined) req.user.bio = bio;
  if (avatarUrl !== undefined) req.user.avatarUrl = avatarUrl;
  await req.user.save();
  res.json({ success: true, data: { user: req.user } });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  const valid = await user.comparePassword(currentPassword);
  if (!valid) throw ApiError.unauthorized('Current password is incorrect');

  user.password = newPassword;
  user.tokenVersion += 1;
  await user.save();

  res.json({
    success: true,
    message: 'Password changed. Please log in again with your new password.',
  });
});

const searchUsers = asyncHandler(async (req, res) => {
  const { q = '', limit = 10 } = req.query;
  const lim = Math.min(parseInt(limit, 10) || 10, 50);
  if (!q.trim()) {
    return res.json({ success: true, data: { users: [] } });
  }

  const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const users = await User.find({
    $or: [{ name: regex }, { email: regex }],
  })
    .limit(lim)
    .select('name email avatarUrl');

  res.json({ success: true, data: { users } });
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('name email avatarUrl bio createdAt');
  if (!user) throw ApiError.notFound('User not found');
  res.json({ success: true, data: { user } });
});

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  searchUsers,
  getUserById,
};
