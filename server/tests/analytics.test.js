const {
  app,
  request,
  createUserWithToken,
  createProjectViaApi,
  createReleaseViaApi,
} = require('./helpers');

describe('Dashboard, Analytics, CSV Export & Health API', () => {
  test('returns health status, dynamic dashboard metrics, analytics overview, and CSV export', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.database).toBe('connected');

    const { authHeader } = await createUserWithToken({ email: 'an@test.dev', role: 'Admin' });
    const projRes = await createProjectViaApi(authHeader, { key: 'ANA' });
    const projectId = projRes.body.data._id;

    const relRes = await createReleaseViaApi(authHeader, projectId, { version: 'v1.0.0' });
    const releaseId = relRes.body.data._id;

    await request(app).post('/api/deployments').set(authHeader).send({
      project: projectId,
      release: releaseId,
      environment: 'Staging',
      status: 'Successful',
      notes: 'Smoke passed',
    });
    await request(app).post('/api/deployments').set(authHeader).send({
      project: projectId,
      release: releaseId,
      environment: 'Staging',
      status: 'Failed',
      notes: 'Config mismatch',
    });

    await request(app).post('/api/incidents').set(authHeader).send({
      title: 'Staging error',
      description: 'Test incident',
      severity: 'Critical',
      project: projectId,
    });

    const dash = await request(app).get('/api/dashboard/summary').set(authHeader);
    expect(dash.status).toBe(200);
    expect(dash.body.data.metrics.totalProjects).toBe(1);
    expect(dash.body.data.metrics.totalDeployments).toBe(2);
    expect(dash.body.data.metrics.deploymentSuccessRate).toBe(50);
    expect(dash.body.data.metrics.activeIncidents).toBe(1);

    const analytics = await request(app).get('/api/analytics/overview').set(authHeader);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.metrics.deploymentSuccessRate).toBe(50);

    const csvRes = await request(app)
      .get('/api/analytics/export?type=deployments')
      .set(authHeader);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Project Key');
    expect(csvRes.text).toContain('ANA');

    const auditRes = await request(app).get('/api/audit-logs').set(authHeader);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(4);
  });
});
