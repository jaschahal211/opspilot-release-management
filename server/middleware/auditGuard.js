const ApiError = require('../utils/ApiError');

const preventAuditModification = (_req, _res, next) => {
  next(new ApiError(403, 'Audit logs are immutable and cannot be created, modified, or deleted via API.'));
};

module.exports = { preventAuditModification };
