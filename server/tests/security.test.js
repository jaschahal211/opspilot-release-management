const { app, request, createUserWithToken, createProjectViaApi } = require('./helpers');

describe('Security, RBAC & Cross-User Isolation', () => {
  test('Viewer has read-only access and is blocked from mutating records', async () => {
    const engineer = await createUserWithToken({ email: 'eng-sec@test.dev', role: 'Engineer' });
    const viewer = await createUserWithToken({ email: 'view-sec@test.dev', role: 'Viewer' });

    await createProjectViaApi(engineer.authHeader, { key: 'SEC' });

    const readRes = await request(app).get('/api/projects').set(viewer.authHeader);
    expect(readRes.status).toBe(200);

    const createBlocked = await createProjectViaApi(viewer.authHeader, { key: 'NOPE' });
    expect(createBlocked.status).toBe(403);

    const auditBlocked = await request(app).get('/api/audit-logs').set(viewer.authHeader);
    expect(auditBlocked.status).toBe(403);
  });

  test('Engineer cannot access or modify another Engineer private project', async () => {
    const engA = await createUserWithToken({ email: 'enga@test.dev', role: 'Engineer' });
    const engB = await createUserWithToken({ email: 'engb@test.dev', role: 'Engineer' });

    const projA = await createProjectViaApi(engA.authHeader, { key: 'PRIVA' });
    const projId = projA.body.data._id;

    // Engineer B does not see Engineer A's project in list
    const listB = await request(app).get('/api/projects').set(engB.authHeader);
    expect(listB.status).toBe(200);
    expect(listB.body.data).toHaveLength(0);

    // Engineer B gets 403 on direct read, update, and delete
    const readB = await request(app).get(`/api/projects/${projId}`).set(engB.authHeader);
    expect(readB.status).toBe(403);

    const updB = await request(app)
      .put(`/api/projects/${projId}`)
      .set(engB.authHeader)
      .send({ name: 'Hijacked' });
    expect(updB.status).toBe(403);

    const delB = await request(app).delete(`/api/projects/${projId}`).set(engB.authHeader);
    expect(delB.status).toBe(403);
  });

  test('Non-Admin users cannot access Admin user management endpoints', async () => {
    const engineer = await createUserWithToken({ email: 'eng-u@test.dev', role: 'Engineer' });
    const res = await request(app).get('/api/users').set(engineer.authHeader);
    expect(res.status).toBe(403);
  });

  test('Audit logs are strictly immutable via API', async () => {
    const admin = await createUserWithToken({ email: 'aud-admin@test.dev', role: 'Admin' });
    const postRes = await request(app).post('/api/audit-logs').set(admin.authHeader).send({});
    expect(postRes.status).toBe(403);

    const delRes = await request(app)
      .delete('/api/audit-logs/507f1f77bcf86cd799439011')
      .set(admin.authHeader);
    expect(delRes.status).toBe(403);
  });
});
