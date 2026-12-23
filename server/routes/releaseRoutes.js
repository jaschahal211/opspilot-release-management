const express = require('express');
const releaseController = require('../controllers/releaseController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { mongoIdParam } = require('../validators/commonValidator');
const {
  createReleaseValidator,
  updateReleaseValidator,
  updateChecklistValidator,
  approvalDecisionValidator,
  rejectReleaseValidator,
} = require('../validators/releaseValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', releaseController.listReleases);
router.get('/:id', mongoIdParam('id'), validate, releaseController.getReleaseById);
router.post(
  '/',
  authorize('Admin', 'Engineer'),
  createReleaseValidator,
  validate,
  releaseController.createRelease
);
router.put(
  '/:id',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  updateReleaseValidator,
  validate,
  releaseController.updateRelease
);
router.patch(
  '/:id/checklist',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  updateChecklistValidator,
  validate,
  releaseController.updateChecklist
);
router.post(
  '/:id/submit',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  approvalDecisionValidator,
  validate,
  releaseController.submitForApproval
);
router.post(
  '/:id/approve',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  approvalDecisionValidator,
  validate,
  releaseController.approveRelease
);
router.post(
  '/:id/reject',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  rejectReleaseValidator,
  validate,
  releaseController.rejectRelease
);
router.delete(
  '/:id',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  validate,
  releaseController.deleteRelease
);

module.exports = router;
