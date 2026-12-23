const { app, request, createUserWithToken, createProjectViaApi } = require('./helpers');

describe('Incidents API', () => {
  test('reports incident, changes severity, adds investigation notes, and resolves with duration', async () => {
    const { authHeader, user } = await createUserWithToken({ email: 'inc@test.dev' });
    const projRes = await createProjectViaApi(authHeader, { key: 'INC' });
    const projectId = projRes.body.data._id;

    const reportedAt = new Date(Date.now() - 45 * 60000).toISOString(); // 45 mins ago
    const createRes = await request(app).post('/api/incidents').set(authHeader).send({
      title: 'API gateway 502 spike',
      description: 'Intermittent 502 responses from upstream worker pool.',
      severity: 'High',
      project: projectId,
      assignedEngineer: user._id.toString(),
      reportedAt,
    });
    expect(createRes.status).toBe(201);
    const incId = createRes.body.data._id;

    // Escalate severity
    const sevRes = await request(app)
      .put(`/api/incidents/${incId}`)
      .set(authHeader)
      .send({ severity: 'Critical' });
    expect(sevRes.status).toBe(200);
    expect(sevRes.body.data.severity).toBe('Critical');

    // Add note (should auto-move Open -> Investigating)
    const noteRes = await request(app)
      .post(`/api/incidents/${incId}/notes`)
      .set(authHeader)
      .send({ note: 'Scaled worker pool and checking connection timeouts.' });
    expect(noteRes.status).toBe(201);
    expect(noteRes.body.data.status).toBe('Investigating');
    expect(noteRes.body.data.investigationNotes).toHaveLength(1);

    // Resolve incident
    const resolveRes = await request(app)
      .post(`/api/incidents/${incId}/resolve`)
      .set(authHeader)
      .send({ resolutionNotes: 'Restored upstream pool capacity and verified 0% 5xx rate.' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('Resolved');
    expect(resolveRes.body.data.resolutionTimeMinutes).toBeGreaterThanOrEqual(44);
  });
});
