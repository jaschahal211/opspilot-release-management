const {
  app,
  request,
  createUserWithToken,
  createProjectViaApi,
  createReleaseViaApi,
  completeAllChecklistItems,
} = require('./helpers');

describe('Releases, Readiness Checklist & Approval Workflow API', () => {
  test('calculates readiness percentage accurately (5/6 = 83.33%) and blocks incomplete submission', async () => {
    const { authHeader } = await createUserWithToken({ email: 'rel@test.dev' });
    const projRes = await createProjectViaApi(authHeader, { key: 'REL' });
    const projectId = projRes.body.data._id;

    const relRes = await createReleaseViaApi(authHeader, projectId, { version: 'v2.0.0' });
    expect(relRes.status).toBe(201);
    const releaseId = relRes.body.data._id;
    expect(relRes.body.data.readiness.readinessPercentage).toBe(0);

    // Complete 5 out of 6 items
    const partialRes = await request(app)
      .patch(`/api/releases/${releaseId}/checklist`)
      .set(authHeader)
      .send({
        items: [
          { key: 'codeReview', completed: true },
          { key: 'automatedTests', completed: true },
          { key: 'securityReview', completed: true },
          { key: 'databaseMigration', completed: true },
          { key: 'rollbackPlan', completed: true },
        ],
      });

    expect(partialRes.status).toBe(200);
    expect(partialRes.body.data.readiness.completedCount).toBe(5);
    expect(partialRes.body.data.readiness.pendingCount).toBe(1);
    expect(partialRes.body.data.readiness.readinessPercentage).toBe(83.33);
    expect(partialRes.body.data.readiness.missingRequirements).toEqual([
      'Deployment configuration verified',
    ]);

    // Submission must fail at 83.33%
    const submitBlocked = await request(app)
      .post(`/api/releases/${releaseId}/submit`)
      .set(authHeader)
      .send({ comment: 'Trying early submit' });
    expect(submitBlocked.status).toBe(422);
    expect(submitBlocked.body.message).toContain('83.33%');
  });

  test('completes full approval workflow and blocks unauthorized non-owner Engineer from approving', async () => {
    const admin = await createUserWithToken({ email: 'admin@test.dev', role: 'Admin' });
    const owner = await createUserWithToken({ email: 'owner@test.dev', role: 'Engineer' });
    const member = await createUserWithToken({ email: 'member@test.dev', role: 'Engineer' });

    const projRes = await createProjectViaApi(owner.authHeader, {
      key: 'APP',
      members: [member.user._id.toString()],
    });
    const projectId = projRes.body.data._id;

    const relRes = await createReleaseViaApi(member.authHeader, projectId, { version: 'v1.5.0' });
    const releaseId = relRes.body.data._id;

    // Complete all 6 checks
    const fullCheckRes = await completeAllChecklistItems(member.authHeader, releaseId);
    expect(fullCheckRes.status).toBe(200);
    expect(fullCheckRes.body.data.readiness.readinessPercentage).toBe(100);
    expect(fullCheckRes.body.data.readiness.readinessStatus).toBe('Ready');

    // Submit for approval
    const submitRes = await request(app)
      .post(`/api/releases/${releaseId}/submit`)
      .set(member.authHeader)
      .send({ comment: 'Ready for approval' });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.status).toBe('Ready for Approval');

    // Non-owner member cannot approve (403)
    const unauthApprove = await request(app)
      .post(`/api/releases/${releaseId}/approve`)
      .set(member.authHeader)
      .send({ comment: 'Self-approving' });
    expect(unauthApprove.status).toBe(403);

    // Admin can reject with comment
    const rejectRes = await request(app)
      .post(`/api/releases/${releaseId}/reject`)
      .set(admin.authHeader)
      .send({ comment: 'Needs updated load test notes' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.status).toBe('Draft');

    // Re-submit and approve
    await request(app)
      .post(`/api/releases/${releaseId}/submit`)
      .set(member.authHeader)
      .send({ comment: 'Notes updated' });
    const approveRes = await request(app)
      .post(`/api/releases/${releaseId}/approve`)
      .set(admin.authHeader)
      .send({ comment: 'LGTM, approved.' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('Approved');
    expect(approveRes.body.data.approvalHistory.length).toBeGreaterThanOrEqual(4);
  });
});
