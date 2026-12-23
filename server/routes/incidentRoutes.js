const express = require('express');
const incidentController = require('../controllers/incidentController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { mongoIdParam } = require('../validators/commonValidator');
const {
  createIncidentValidator,
  updateIncidentValidator,
  addIncidentNoteValidator,
  resolveIncidentValidator,
} = require('../validators/incidentValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', incidentController.listIncidents);
router.get('/:id', mongoIdParam('id'), validate, incidentController.getIncidentById);
router.post(
  '/',
  authorize('Admin', 'Engineer'),
  createIncidentValidator,
  validate,
  incidentController.createIncident
);
router.put(
  '/:id',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  updateIncidentValidator,
  validate,
  incidentController.updateIncident
);
router.post(
  '/:id/notes',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  addIncidentNoteValidator,
  validate,
  incidentController.addInvestigationNote
);
router.post(
  '/:id/resolve',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  resolveIncidentValidator,
  validate,
  incidentController.resolveIncident
);
router.delete(
  '/:id',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  validate,
  incidentController.deleteIncident
);

module.exports = router;
