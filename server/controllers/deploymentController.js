const deploymentService = require('../services/deploymentService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');

const listDeployments = asyncHandler(async (req, res) => {
  const { items, pagination } = await deploymentService.listDeployments(req.query, req.user);
  sendSuccess(res, 200, 'Deployments retrieved.', items, pagination);
});

const getDeploymentById = asyncHandler(async (req, res) => {
  const data = await deploymentService.getDeploymentById(req.params.id, req.user);
  sendSuccess(res, 200, 'Deployment details retrieved.', data);
});

const createDeployment = asyncHandler(async (req, res) => {
  const deployment = await deploymentService.createDeployment(req.body, req.user);
  sendSuccess(res, 201, 'Deployment record created successfully.', deployment);
});

const updateDeploymentStatus = asyncHandler(async (req, res) => {
  const deployment = await deploymentService.updateDeploymentStatus(
    req.params.id,
    req.body,
    req.user
  );
  sendSuccess(res, 200, 'Deployment status updated successfully.', deployment);
});

const deleteDeployment = asyncHandler(async (req, res) => {
  const result = await deploymentService.deleteDeployment(req.params.id, req.user);
  sendSuccess(res, 200, 'Deployment record deleted successfully.', result);
});

module.exports = {
  listDeployments,
  getDeploymentById,
  createDeployment,
  updateDeploymentStatus,
  deleteDeployment,
};
