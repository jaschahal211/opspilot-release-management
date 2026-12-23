const analyticsService = require('../services/analyticsService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');

const getOverview = asyncHandler(async (req, res) => {
  const data = await analyticsService.getAnalyticsOverview(req.query, req.user);
  sendSuccess(res, 200, 'Analytics overview retrieved.', data);
});

const exportReport = asyncHandler(async (req, res) => {
  const { filename, csv } = await analyticsService.exportCsv(req.query, req.user);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
});

module.exports = { getOverview, exportReport };
