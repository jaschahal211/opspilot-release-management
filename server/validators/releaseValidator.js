const { body } = require('express-validator');
const Release = require('../models/Release');

const checklistKeys = Release.DEFAULT_CHECKLIST_ITEMS.map((i) => i.key);

const createReleaseValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Release title is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Release title must be between 2 and 120 characters.'),
  body('project')
    .notEmpty()
    .withMessage('Project is required.')
    .isMongoId()
    .withMessage('Invalid project ID.'),
  body('version')
    .trim()
    .notEmpty()
    .withMessage('Version number is required.')
    .matches(/^v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/)
    .withMessage('Version must follow semantic versioning (e.g., 1.2.0 or v1.2.0-rc.1).'),
  body('targetEnvironment')
    .optional()
    .isIn(['Development', 'Staging', 'Production'])
    .withMessage('Invalid target environment.'),
  body('assignedEngineer')
    .optional({ values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid assigned engineer ID.'),
  body('releaseDate')
    .notEmpty()
    .withMessage('Release date is required.')
    .isISO8601()
    .withMessage('Release date must be a valid ISO date.'),
  body('releaseNotes')
    .optional()
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Release notes cannot exceed 3000 characters.'),
  body('status')
    .optional()
    .isIn(['Draft', 'Planned'])
    .withMessage('New releases must start in Draft or Planned status.'),
];

const updateReleaseValidator = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Release title must be between 2 and 120 characters.'),
  body('version')
    .optional()
    .trim()
    .matches(/^v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/)
    .withMessage('Version must follow semantic versioning (e.g., 1.2.0 or v1.2.0-rc.1).'),
  body('targetEnvironment')
    .optional()
    .isIn(['Development', 'Staging', 'Production'])
    .withMessage('Invalid target environment.'),
  body('assignedEngineer')
    .optional({ nullable: true, values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid assigned engineer ID.'),
  body('releaseDate').optional().isISO8601().withMessage('Release date must be a valid ISO date.'),
  body('releaseNotes')
    .optional()
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Release notes cannot exceed 3000 characters.'),
  body('status')
    .optional()
    .isIn(Release.STATUSES)
    .withMessage(`Status must be one of: ${Release.STATUSES.join(', ')}.`),
];

const updateChecklistValidator = [
  body('items').isArray({ min: 1 }).withMessage('Checklist items array is required.'),
  body('items.*.key')
    .isIn(checklistKeys)
    .withMessage(`Checklist item key must be one of: ${checklistKeys.join(', ')}.`),
  body('items.*.completed').isBoolean().withMessage('Checklist completed value must be boolean.'),
  body('items.*.notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Checklist notes cannot exceed 500 characters.'),
];

const approvalDecisionValidator = [
  body('comment')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Approval comment cannot exceed 500 characters.'),
];

const rejectReleaseValidator = [
  body('comment')
    .trim()
    .notEmpty()
    .withMessage('A rejection reason is required.')
    .isLength({ min: 3, max: 500 })
    .withMessage('Rejection comment must be between 3 and 500 characters.'),
];

module.exports = {
  createReleaseValidator,
  updateReleaseValidator,
  updateChecklistValidator,
  approvalDecisionValidator,
  rejectReleaseValidator,
};
