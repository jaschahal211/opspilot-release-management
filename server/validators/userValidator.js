const { body } = require('express-validator');
const User = require('../models/User');

const updateUserValidator = [
  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters.'),
  body('title')
    .optional()
    .trim()
    .isLength({ max: 80 })
    .withMessage('Job title cannot exceed 80 characters.'),
  body('role')
    .optional()
    .isIn(User.ROLES)
    .withMessage(`Role must be one of: ${User.ROLES.join(', ')}.`),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean.'),
];

module.exports = { updateUserValidator };
