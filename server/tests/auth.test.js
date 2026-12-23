const { app, request } = require('./helpers');

describe('Authentication API', () => {
  test('registers a new Engineer successfully and never exposes passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Asha Rao',
      email: 'asha@example.com',
      password: 'Password123',
      title: 'Backend Engineer',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('asha@example.com');
    expect(res.body.data.user.role).toBe('Engineer');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('rejects self-registration as Admin', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Mallory',
      email: 'mallory@example.com',
      password: 'Password123',
      role: 'Admin',
    });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  test('prevents duplicate email registration with 409 Conflict', async () => {
    const payload = {
      fullName: 'Asha Rao',
      email: 'dup@example.com',
      password: 'Password123',
    };
    await request(app).post('/api/auth/register').send(payload);
    const res = await request(app).post('/api/auth/register').send(payload);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('logs in with valid credentials and returns JWT', async () => {
    await request(app).post('/api/auth/register').send({
      fullName: 'Dev User',
      email: 'dev@example.com',
      password: 'Password123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'dev@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('rejects login with invalid password (401)', async () => {
    await request(app).post('/api/auth/register').send({
      fullName: 'Dev User',
      email: 'dev2@example.com',
      password: 'Password123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'dev2@example.com',
      password: 'WrongPassword9',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('protects /api/auth/me without valid token', async () => {
    const resNoToken = await request(app).get('/api/auth/me');
    expect(resNoToken.status).toBe(401);

    const resBadToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(resBadToken.status).toBe(401);
  });

  test('allows authenticated user to read /me, update profile, and change password', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Profile User',
      email: 'profile@example.com',
      password: 'Password123',
    });
    const auth = { Authorization: `Bearer ${reg.body.data.token}` };

    const meRes = await request(app).get('/api/auth/me').set(auth);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('profile@example.com');

    const updRes = await request(app)
      .put('/api/auth/profile')
      .set(auth)
      .send({ fullName: 'Updated Name', title: 'Lead SRE' });
    expect(updRes.status).toBe(200);
    expect(updRes.body.data.user.fullName).toBe('Updated Name');

    const pwdRes = await request(app)
      .put('/api/auth/password')
      .set(auth)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword456' });
    expect(pwdRes.status).toBe(200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'profile@example.com',
      password: 'NewPassword456',
    });
    expect(loginNew.status).toBe(200);
  });
});
