const auditService = require('../services/auditService');
const { getAuthorizedProjectIds } = require('../services/projectService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');

const listAuditLogs = asyncHandler(async (req, res) => {
  const authorizedProjectIds = await getAuthorizedProjectIds(req.user);
  const { items, pagination } = await auditService.listAuditLogs(
    req.query,
    req.user,
    authorizedProjectIds
  );
  sendSuccess(res, 200, 'Audit logs retrieved.', items, pagination);
});

module.exports = { listAuditLogs };
