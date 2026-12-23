const projectService = require('../services/projectService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');

const listProjects = asyncHandler(async (req, res) => {
  const { items, pagination } = await projectService.listProjects(req.query, req.user);
  sendSuccess(res, 200, 'Projects retrieved.', items, pagination);
});

const getProjectById = asyncHandler(async (req, res) => {
  const data = await projectService.getProjectById(req.params.id, req.user);
  sendSuccess(res, 200, 'Project details retrieved.', data);
});

const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.body, req.user);
  sendSuccess(res, 201, 'Project created successfully.', project);
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.params.id, req.body, req.user);
  sendSuccess(res, 200, 'Project updated successfully.', project);
});

const deleteProject = asyncHandler(async (req, res) => {
  const result = await projectService.deleteProject(req.params.id, req.user);
  sendSuccess(res, 200, 'Project deleted successfully.', result);
});

module.exports = { listProjects, getProjectById, createProject, updateProject, deleteProject };
