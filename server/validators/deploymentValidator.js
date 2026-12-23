const { body } = require('express-validator');
const Deployment = require('../models/Deployment');

const createDeploymentValidator = [
  body('project')
    .notEmpty()
    .withMessage('Project is required.')
    .isMongoId()
    .withMessage('Invalid project ID.'),
  body('release')
    .notEmpty()
    .withMessage('Release is required.')
    .isMongoId()
    .withMessage('Invalid release ID.'),
  body('environment')
    .notEmpty()
    .withMessage('Environment is required.')
    .isIn(Deployment.ENVIRONMENTS)
    .withMessage(`Environment must be one of: ${Deployment.ENVIRONMENTS.join(', ')}.`),
  body('status')
    .optional()
    .isIn(Deployment.STATUSES)
    .withMessage(`Status must be one of: ${Deployment.STATUSES.join(', ')}.`),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Deployment notes cannot exceed 2000 characters.'),
  body('commitRef')
    .optional()
    .trim()
    .isLength({ max: 64 })
    .withMessage('Commit reference cannot exceed 64 characters.'),
  body('startedAt').optional().isISO8601().withMessage('startedAt must be a valid ISO date.'),
  body('completedAt')
    .optional({ nullable: true, values: 'falsy' })
    .isISO8601()
    .withMessage('completedAt must be a valid ISO date.'),
];

const updateDeploymentStatusValidator = [
  body('status')
    .notEmpty()
    .withMessage('Status is required.')
    .isIn(Deployment.STATUSES)
    .withMessage(`Status must be one of: ${Deployment.STATUSES.join(', ')}.`),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Deployment notes cannot exceed 2000 characters.'),
  body('completedAt')
    .optional({ nullable: true, values: 'falsy' })
    .isISO8601()
    .withMessage('completedAt must be a valid ISO date.'),
];

module.exports = { createDeploymentValidator, updateDeploymentStatusValidator };
