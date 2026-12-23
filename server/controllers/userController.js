const User = require('../models/User');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');
const { parsePagination, buildPaginationMeta, escapeRegex } = require('../utils/pagination');
const { recordAudit } = require('../services/auditService');

const listAssignableUsers = asyncHandler(async (_req, res) => {
  const users = await User.find({ isActive: true })
    .select('fullName email role title')
    .sort({ fullName: 1 })
    .lean();
  sendSuccess(res, 200, 'Assignable users retrieved.', users);
});

const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 15, 100);
  const filter = {};

  if (req.query.role) filter.role = req.query.role;
  if (req.query.isActive === 'true') filter.isActive = true;
  if (req.query.isActive === 'false') filter.isActive = false;

  if (req.query.search) {
    const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    filter.$or = [{ fullName: regex }, { email: regex }, { title: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  sendSuccess(res, 200, 'Users retrieved.', users, buildPaginationMeta(page, limit, total));
});

const updateUser = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) {
    throw new ApiError(404, 'User not found.');
  }

  if (target._id.toString() === req.user._id.toString()) {
    if (req.body.role && req.body.role !== 'Admin') {
      throw new ApiError(422, 'Administrators cannot demote their own account.');
    }
    if (req.body.isActive === false) {
      throw new ApiError(422, 'Administrators cannot deactivate their own account.');
    }
  }

  const prevRole = target.role;
  ['fullName', 'title', 'role', 'isActive'].forEach((field) => {
    if (req.body[field] !== undefined) target[field] = req.body[field];
  });
  await target.save();

  await recordAudit({
    user: req.user,
    action: prevRole !== target.role ? 'USER_ROLE_CHANGED' : 'USER_UPDATED',
    entityType: 'User',
    entityId: target._id,
    description:
      prevRole !== target.role
        ? `Changed role for ${target.email} from ${prevRole} to ${target.role}.`
        : `Updated user account ${target.email}.`,
  });

  sendSuccess(res, 200, 'User updated successfully.', target.toJSON());
});

const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    throw new ApiError(422, 'You cannot delete your own administrator account.');
  }

  const target = await User.findById(req.params.id);
  if (!target) {
    throw new ApiError(404, 'User not found.');
  }

  const ownedCount = await Project.countDocuments({ owner: target._id });
  if (ownedCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete user who owns ${ownedCount} project(s). Deactivate the account or reassign ownership first.`
    );
  }

  await Project.updateMany({ members: target._id }, { $pull: { members: target._id } });
  await User.findByIdAndDelete(target._id);

  await recordAudit({
    user: req.user,
    action: 'USER_DELETED',
    entityType: 'User',
    entityId: target._id,
    description: `Deleted user account ${target.email}.`,
  });

  sendSuccess(res, 200, 'User deleted successfully.', { deletedId: target._id });
});

module.exports = { listAssignableUsers, listUsers, updateUser, deleteUser };
