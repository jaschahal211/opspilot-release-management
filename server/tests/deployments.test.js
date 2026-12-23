const {
  app,
  request,
  createUserWithToken,
  createProjectViaApi,
  createReleaseViaApi,
  completeAllChecklistItems,
} = require('./helpers');

describe('Deployments API', () => {
  test('creates deployment, validates transitions, computes duration, and syncs Production release status', async () => {
    const admin = await createUserWithToken({ email: 'dep-admin@test.dev', role: 'Admin' });
    const projRes = await createProjectViaApi(admin.authHeader, { key: 'DEP' });
    const projectId = projRes.body.data._id;

    const relRes = await createReleaseViaApi(admin.authHeader, projectId, { version: 'v3.0.0' });
    const releaseId = relRes.body.data._id;

    // Unapproved Production deployment must be rejected
    const prodBlocked = await request(app).post('/api/deployments').set(admin.authHeader).send({
      project: projectId,
      release: releaseId,
      environment: 'Production',
      status: 'Pending',
    });
    expect(prodBlocked.status).toBe(422);

    // Approve release
    await completeAllChecklistItems(admin.authHeader, releaseId);
    await request(app).post(`/api/releases/${releaseId}/submit`).set(admin.authHeader).send({});
    await request(app).post(`/api/releases/${releaseId}/approve`).set(admin.authHeader).send({});

    const startTime = new Date(Date.now() - 180000).toISOString(); // 3 min ago
    const depRes = await request(app).post('/api/deployments').set(admin.authHeader).send({
      project: projectId,
      release: releaseId,
      environment: 'Production',
      status: 'Pending',
      startedAt: startTime,
      notes: 'Initial prod rollout',
    });
    expect(depRes.status).toBe(201);
    const depId = depRes.body.data._id;

    // Invalid jump Pending -> Successful must fail
    const badTransition = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set(admin.authHeader)
      .send({ status: 'Successful' });
    expect(badTransition.status).toBe(422);

    // Valid Pending -> In Progress -> Successful
    const inProgRes = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set(admin.authHeader)
      .send({ status: 'In Progress' });
    expect(inProgRes.status).toBe(200);

    const successRes = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set(admin.authHeader)
      .send({ status: 'Successful', completedAt: new Date().toISOString() });
    expect(successRes.status).toBe(200);
    expect(successRes.body.data.durationSeconds).toBeGreaterThanOrEqual(170);

    // Release synced to Deployed
    const relAfter = await request(app).get(`/api/releases/${releaseId}`).set(admin.authHeader);
    expect(relAfter.body.data.release.status).toBe('Deployed');

    // History filter
    const histRes = await request(app)
      .get(`/api/deployments?project=${projectId}&environment=Production&status=Successful`)
      .set(admin.authHeader);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data).toHaveLength(1);
  });
});
