const { body } = require('express-validator');
const Project = require('../models/Project');

const createProjectValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Project name is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Project name must be between 2 and 100 characters.'),
  body('key')
    .trim()
    .notEmpty()
    .withMessage('Project key is required.')
    .toUpperCase()
    .matches(/^[A-Z][A-Z0-9-]{1,14}$/)
    .withMessage('Project key must be 2–15 uppercase letters, digits, or hyphens starting with a letter.'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters.'),
  body('environment')
    .optional()
    .isIn(Project.ENVIRONMENTS)
    .withMessage(`Environment must be one of: ${Project.ENVIRONMENTS.join(', ')}.`),
  body('status')
    .optional()
    .isIn(Project.STATUSES)
    .withMessage(`Status must be one of: ${Project.STATUSES.join(', ')}.`),
  body('serviceTier')
    .optional()
    .isIn(['Tier 1 - Critical', 'Tier 2 - High', 'Tier 3 - Standard'])
    .withMessage('Invalid service tier.'),
  body('repositoryUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Repository URL must be a valid http(s) URL.'),
  body('members').optional().isArray().withMessage('Members must be an array of user IDs.'),
  body('members.*').optional().isMongoId().withMessage('Each member ID must be a valid ID.'),
];

const updateProjectValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Project name must be between 2 and 100 characters.'),
  body('key')
    .optional()
    .trim()
    .toUpperCase()
    .matches(/^[A-Z][A-Z0-9-]{1,14}$/)
    .withMessage('Project key must be 2–15 uppercase letters, digits, or hyphens starting with a letter.'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters.'),
  body('environment')
    .optional()
    .isIn(Project.ENVIRONMENTS)
    .withMessage(`Environment must be one of: ${Project.ENVIRONMENTS.join(', ')}.`),
  body('status')
    .optional()
    .isIn(Project.STATUSES)
    .withMessage(`Status must be one of: ${Project.STATUSES.join(', ')}.`),
  body('serviceTier')
    .optional()
    .isIn(['Tier 1 - Critical', 'Tier 2 - High', 'Tier 3 - Standard'])
    .withMessage('Invalid service tier.'),
  body('repositoryUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Repository URL must be a valid http(s) URL.'),
  body('members').optional().isArray().withMessage('Members must be an array of user IDs.'),
  body('members.*').optional().isMongoId().withMessage('Each member ID must be a valid ID.'),
];

module.exports = { createProjectValidator, updateProjectValidator };
