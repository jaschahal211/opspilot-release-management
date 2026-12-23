const { body } = require('express-validator');
const Incident = require('../models/Incident');

const createIncidentValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Incident title is required.')
    .isLength({ min: 3, max: 150 })
    .withMessage('Incident title must be between 3 and 150 characters.'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Incident description is required.')
    .isLength({ max: 3000 })
    .withMessage('Description cannot exceed 3000 characters.'),
  body('severity')
    .notEmpty()
    .withMessage('Severity is required.')
    .isIn(Incident.SEVERITIES)
    .withMessage(`Severity must be one of: ${Incident.SEVERITIES.join(', ')}.`),
  body('status')
    .optional()
    .isIn(Incident.STATUSES)
    .withMessage(`Status must be one of: ${Incident.STATUSES.join(', ')}.`),
  body('project')
    .notEmpty()
    .withMessage('Project is required.')
    .isMongoId()
    .withMessage('Invalid project ID.'),
  body('relatedDeployment')
    .optional({ nullable: true, values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid deployment ID.'),
  body('assignedEngineer')
    .optional({ nullable: true, values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid assigned engineer ID.'),
  body('reportedAt').optional().isISO8601().withMessage('reportedAt must be a valid ISO date.'),
];

const updateIncidentValidator = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Incident title must be between 3 and 150 characters.'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Description cannot exceed 3000 characters.'),
  body('severity')
    .optional()
    .isIn(Incident.SEVERITIES)
    .withMessage(`Severity must be one of: ${Incident.SEVERITIES.join(', ')}.`),
  body('status')
    .optional()
    .isIn(Incident.STATUSES)
    .withMessage(`Status must be one of: ${Incident.STATUSES.join(', ')}.`),
  body('relatedDeployment')
    .optional({ nullable: true, values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid deployment ID.'),
  body('assignedEngineer')
    .optional({ nullable: true, values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid assigned engineer ID.'),
  body('resolutionNotes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Resolution notes cannot exceed 2000 characters.'),
];

const addIncidentNoteValidator = [
  body('note')
    .trim()
    .notEmpty()
    .withMessage('Investigation note text is required.')
    .isLength({ min: 2, max: 1500 })
    .withMessage('Investigation note must be between 2 and 1500 characters.'),
];

const resolveIncidentValidator = [
  body('resolutionNotes')
    .trim()
    .notEmpty()
    .withMessage('Resolution notes are required when resolving an incident.')
    .isLength({ min: 5, max: 2000 })
    .withMessage('Resolution notes must be between 5 and 2000 characters.'),
];

module.exports = {
  createIncidentValidator,
  updateIncidentValidator,
  addIncidentNoteValidator,
  resolveIncidentValidator,
};
