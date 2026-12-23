const incidentService = require('../services/incidentService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');

const listIncidents = asyncHandler(async (req, res) => {
  const { items, pagination } = await incidentService.listIncidents(req.query, req.user);
  sendSuccess(res, 200, 'Incidents retrieved.', items, pagination);
});

const getIncidentById = asyncHandler(async (req, res) => {
  const data = await incidentService.getIncidentById(req.params.id, req.user);
  sendSuccess(res, 200, 'Incident details retrieved.', data);
});

const createIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.createIncident(req.body, req.user);
  sendSuccess(res, 201, 'Incident reported successfully.', incident);
});

const updateIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.updateIncident(req.params.id, req.body, req.user);
  sendSuccess(res, 200, 'Incident updated successfully.', incident);
});

const addInvestigationNote = asyncHandler(async (req, res) => {
  const incident = await incidentService.addInvestigationNote(
    req.params.id,
    req.body.note,
    req.user
  );
  sendSuccess(res, 201, 'Investigation note added.', incident);
});

const resolveIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.resolveIncident(
    req.params.id,
    req.body.resolutionNotes,
    req.user
  );
  sendSuccess(res, 200, 'Incident resolved successfully.', incident);
});

const deleteIncident = asyncHandler(async (req, res) => {
  const result = await incidentService.deleteIncident(req.params.id, req.user);
  sendSuccess(res, 200, 'Incident deleted successfully.', result);
});

module.exports = {
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  addInvestigationNote,
  resolveIncident,
  deleteIncident,
};
