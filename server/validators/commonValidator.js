const { param } = require('express-validator');

const mongoIdParam = (name = 'id') =>
  param(name).isMongoId().withMessage(`Invalid ${name} format.`);

module.exports = { mongoIdParam };
