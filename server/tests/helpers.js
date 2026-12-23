const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const { signToken } = require('../services/authService');

const createUserWithToken = async ({
  fullName = 'Test Engineer',
  email = 'engineer@test.dev',
  password = 'Password123',
  role = 'Engineer',
  title = 'Software Engineer',
} = {}) => {
  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    fullName,
    email,
    passwordHash,
    role,
    title,
    isActive: true,
  });
  const token = signToken(user);
  return { user, token, authHeader: { Authorization: `Bearer ${token}` } };
};

const createProjectViaApi = async (authHeader, overrides = {}) => {
  const payload = {
    name: 'Payment Core API',
    key: 'PCA',
    description: 'Core payment orchestration service.',
    environment: 'Production',
    status: 'Active',
    ...overrides,
  };
  const res = await request(app).post('/api/projects').set(authHeader).send(payload);
  return res;
};

const createReleaseViaApi = async (authHeader, projectId, overrides = {}) => {
  const payload = {
    title: 'Checkout Reliability Update',
    project: projectId,
    version: 'v1.0.0',
    targetEnvironment: 'Production',
    releaseDate: new Date(Date.now() + 86400000 * 3).toISOString(),
    releaseNotes: 'Fixes timeout retries.',
    ...overrides,
  };
  return request(app).post('/api/releases').set(authHeader).send(payload);
};

const completeAllChecklistItems = async (authHeader, releaseId) => {
  const keys = [
    'codeReview',
    'automatedTests',
    'securityReview',
    'databaseMigration',
    'rollbackPlan',
    'deploymentConfig',
  ];
  return request(app)
    .patch(`/api/releases/${releaseId}/checklist`)
    .set(authHeader)
    .send({
      items: keys.map((key) => ({ key, completed: true, notes: 'Verified in test' })),
    });
};

module.exports = {
  app,
  request,
  createUserWithToken,
  createProjectViaApi,
  createReleaseViaApi,
  completeAllChecklistItems,
};
