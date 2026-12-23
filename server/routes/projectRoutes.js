const express = require('express');
const projectController = require('../controllers/projectController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { mongoIdParam } = require('../validators/commonValidator');
const {
  createProjectValidator,
  updateProjectValidator,
} = require('../validators/projectValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', projectController.listProjects);
router.get('/:id', mongoIdParam('id'), validate, projectController.getProjectById);
router.post(
  '/',
  authorize('Admin', 'Engineer'),
  createProjectValidator,
  validate,
  projectController.createProject
);
router.put(
  '/:id',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  updateProjectValidator,
  validate,
  projectController.updateProject
);
router.delete(
  '/:id',
  authorize('Admin', 'Engineer'),
  mongoIdParam('id'),
  validate,
  projectController.deleteProject
);

module.exports = router;
