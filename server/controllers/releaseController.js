const releaseService = require('../services/releaseService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');

const listReleases = asyncHandler(async (req, res) => {
  const { items, pagination } = await releaseService.listReleases(req.query, req.user);
  sendSuccess(res, 200, 'Releases retrieved.', items, pagination);
});

const getReleaseById = asyncHandler(async (req, res) => {
  const data = await releaseService.getReleaseById(req.params.id, req.user);
  sendSuccess(res, 200, 'Release details retrieved.', data);
});

const createRelease = asyncHandler(async (req, res) => {
  const release = await releaseService.createRelease(req.body, req.user);
  sendSuccess(res, 201, 'Release created successfully.', release);
});

const updateRelease = asyncHandler(async (req, res) => {
  const release = await releaseService.updateRelease(req.params.id, req.body, req.user);
  sendSuccess(res, 200, 'Release updated successfully.', release);
});

const updateChecklist = asyncHandler(async (req, res) => {
  const release = await releaseService.updateChecklist(req.params.id, req.body.items, req.user);
  sendSuccess(res, 200, 'Readiness checklist updated successfully.', release);
});

const submitForApproval = asyncHandler(async (req, res) => {
  const release = await releaseService.submitForApproval(
    req.params.id,
    req.body?.comment,
    req.user
  );
  sendSuccess(res, 200, 'Release submitted for approval.', release);
});

const approveRelease = asyncHandler(async (req, res) => {
  const release = await releaseService.approveRelease(req.params.id, req.body?.comment, req.user);
  sendSuccess(res, 200, 'Release approved successfully.', release);
});

const rejectRelease = asyncHandler(async (req, res) => {
  const release = await releaseService.rejectRelease(req.params.id, req.body.comment, req.user);
  sendSuccess(res, 200, 'Release rejected and returned to Draft.', release);
});

const deleteRelease = asyncHandler(async (req, res) => {
  const result = await releaseService.deleteRelease(req.params.id, req.user);
  sendSuccess(res, 200, 'Release deleted successfully.', result);
});

module.exports = {
  listReleases,
  getReleaseById,
  createRelease,
  updateRelease,
  updateChecklist,
  submitForApproval,
  approveRelease,
  rejectRelease,
  deleteRelease,
};
