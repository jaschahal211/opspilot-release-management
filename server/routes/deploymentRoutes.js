const express = require('express');
const deploymentController = require('../controllers/deploymentController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { mongoIdParam } = require('../validators/commonValidator');
const {
  createDeploymentValidator,
  updateDeploymentStatusValidator,
} = require('../validators/deploymentValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', deploymentController.listDeployments);
router.get('/:id', mongoIdParam('id'), validate, deploymentController.getDeploymentById);
router.post(
  '/',
  authorize('Admin', 'Engineer'),
  createDeploymentValidator,
  validate,
  deploymentController.createDeployment
);
router.patch(
  '/:id/status',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  updateDeploymentStatusValidator,
  validate,
  deploymentController.updateDeploymentStatus
);
router.delete(
  '/:id',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  validate,
  deploymentController.deleteDeployment
);

module.exports = router;
