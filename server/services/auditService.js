const AuditLog = require('../models/AuditLog');
const { parsePagination, buildPaginationMeta, escapeRegex } = require('../utils/pagination');

const recordAudit = async ({
  user = null,
  action,
  entityType,
  entityId,
  project = null,
  description,
  metadata = {},
}) => {
  try {
    await AuditLog.create({
      user: user?._id || user?.id || null,
      userEmail: user?.email || 'system',
      action,
      entityType,
      entityId: String(entityId),
      project: project || null,
      description,
      metadata,
      timestamp: new Date(),
    });
  } catch (err) {
    // Do not break primary user operation if audit logging encounters a transient error
    if (process.env.NODE_ENV !== 'test') {
      console.error('[AuditLog] Failed to persist audit entry:', err.message);
    }
  }
};

const listAuditLogs = async (query, user, authorizedProjectIds) => {
  const { page, limit, skip } = parsePagination(query, 15, 100);
  const filter = {};

  if (user.role !== 'Admin') {
    filter.$or = [
      { user: user._id },
      { project: { $in: authorizedProjectIds } },
    ];
  }

  if (query.action) filter.action = query.action;
  if (query.entityType) filter.entityType = query.entityType;
  if (query.project) filter.project = query.project;
  if (query.user) filter.user = query.user;

  if (query.startDate || query.endDate) {
    filter.timestamp = {};
    if (query.startDate) filter.timestamp.$gte = new Date(query.startDate);
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.timestamp.$lte = end;
    }
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    const searchCond = [{ description: regex }, { userEmail: regex }, { entityId: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'fullName email role')
      .populate('project', 'name key')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(page, limit, total),
  };
};

module.exports = { recordAudit, listAuditLogs };
