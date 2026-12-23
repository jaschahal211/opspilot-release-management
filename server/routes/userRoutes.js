const express = require('express');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { mongoIdParam } = require('../validators/commonValidator');
const { updateUserValidator } = require('../validators/userValidator');

const router = express.Router();

router.use(authenticate);

// Lightweight directory for assignment dropdowns (no sensitive data)
router.get('/assignable', userController.listAssignableUsers);

// Admin-only user management endpoints
router.get('/', authorize('Admin'), userController.listUsers);
router.put(
  '/:id',
  authorize('Admin'),
  mongoIdParam('id'),
  updateUserValidator,
  validate,
  userController.updateUser
);
router.delete(
  '/:id',
  authorize('Admin'),
  mongoIdParam('id'),
  validate,
  userController.deleteUser
);

module.exports = router;
