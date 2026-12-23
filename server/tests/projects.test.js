const { app, request, createUserWithToken, createProjectViaApi } = require('./helpers');

describe('Projects API', () => {
  test('supports full CRUD lifecycle for authorized Engineer', async () => {
    const { authHeader } = await createUserWithToken();

    // Create
    const createRes = await createProjectViaApi(authHeader, { name: 'Gateway API', key: 'GWA' });
    expect(createRes.status).toBe(201);
    const projectId = createRes.body.data._id;
    expect(createRes.body.data.key).toBe('GWA');

    // Read list with search & pagination
    const listRes = await request(app)
      .get('/api/projects?search=Gateway&page=1&limit=5')
      .set(authHeader);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.pagination.total).toBe(1);

    // Read details
    const detailRes = await request(app).get(`/api/projects/${projectId}`).set(authHeader);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.project.name).toBe('Gateway API');

    // Update
    const updateRes = await request(app)
      .put(`/api/projects/${projectId}`)
      .set(authHeader)
      .send({ status: 'Maintenance', description: 'Scheduled upgrade.' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.status).toBe('Maintenance');

    // Delete
    const delRes = await request(app).delete(`/api/projects/${projectId}`).set(authHeader);
    expect(delRes.status).toBe(200);

    const afterDel = await request(app).get(`/api/projects/${projectId}`).set(authHeader);
    expect(afterDel.status).toBe(404);
  });

  test('rejects invalid input and duplicate project keys', async () => {
    const { authHeader } = await createUserWithToken();

    const invalidRes = await request(app)
      .post('/api/projects')
      .set(authHeader)
      .send({ name: 'X', key: '1invalid' });
    expect(invalidRes.status).toBe(422);

    await createProjectViaApi(authHeader, { key: 'DUP' });
    const dupRes = await createProjectViaApi(authHeader, { name: 'Another', key: 'DUP' });
    expect(dupRes.status).toBe(409);
  });

  test('handles malformed MongoDB ObjectId cleanly with 422', async () => {
    const { authHeader } = await createUserWithToken();
    const res = await request(app).get('/api/projects/not-a-valid-id').set(authHeader);
    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });
});
