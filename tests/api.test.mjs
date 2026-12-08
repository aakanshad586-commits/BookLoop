import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it } from 'vitest';
import { createApiHandler } from '../server/index.mjs';
import { SEED_USERS } from '../server/seedData.mjs';

async function callApi(handler, method, url, body, token) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = token ? { authorization: `Bearer ${token}` } : {};
  req.destroy = () => {};

  let statusCode = 200;
  let rawBody = '';

  const res = {
    writeHead(code) {
      statusCode = code;
    },
    end(chunk) {
      if (chunk) rawBody += chunk;
    },
  };

  const promise = handler(req, res);
  queueMicrotask(() => {
    if (body !== undefined) {
      req.emit('data', Buffer.from(JSON.stringify(body), 'utf8'));
    }
    req.emit('end');
  });

  await promise;
  return {
    status: statusCode,
    data: rawBody ? JSON.parse(rawBody) : {},
  };
}

describe('BookLoop Local Backend API Workflows', () => {
  const tempFiles = [];

  afterEach(() => {
    for (const file of tempFiles.splice(0)) {
      if (fs.existsSync(file)) fs.rmSync(file, { force: true });
    }
  });

  it('executes auth, resource CRUD, borrow/approve/return workflow, trust score, and admin checks', async () => {
    const dbFile = path.join(os.tmpdir(), `bookloop-test-${Date.now()}.json`);
    tempFiles.push(dbFile);
    const handler = createApiHandler(dbFile);

    // 1. Register student
    const reg = await callApi(handler, 'POST', '/api/auth/register', {
      name: 'Kiran Patel',
      email: 'kiran@bookloop.edu',
      password: 'Password123',
      college: 'National Institute of Engineering',
      branch: 'Computer Science',
      semester: 4,
    });
    expect(reg.status).toBe(201);
    const kiranToken = reg.data.token;
    const kiran = reg.data.profile;
    expect(kiran.trust_score).toBe(50);

    // 2. Login as Arjun (owner)
    const arjunLogin = await callApi(handler, 'POST', '/api/auth/login', {
      email: 'arjun@bookloop.edu',
      password: 'BookLoop123!',
    });
    expect(arjunLogin.status).toBe(200);
    const arjunToken = arjunLogin.data.token;
    const arjunBefore = arjunLogin.data.profile;

    const dsaId = '22222222-2222-4222-8222-222222222201';

    // 3. Prevent self-borrowing
    const selfReq = await callApi(
      handler,
      'POST',
      '/api/requests',
      { resource_id: dsaId, message: 'Self borrow' },
      arjunToken,
    );
    expect(selfReq.status).toBe(400);

    // 4. Kiran requests DSA book
    const futureDue = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
    const createReq = await callApi(
      handler,
      'POST',
      '/api/requests',
      { resource_id: dsaId, message: 'Exam prep', requested_due_date: futureDue },
      kiranToken,
    );
    expect(createReq.status).toBe(201);
    const requestId = createReq.data.request.id;

    // 5. Prevent duplicate request
    const dupReq = await callApi(
      handler,
      'POST',
      '/api/requests',
      { resource_id: dsaId, message: 'Duplicate' },
      kiranToken,
    );
    expect(dupReq.status).toBe(409);

    // 6. Non-owner cannot approve
    const badApprove = await callApi(
      handler,
      'POST',
      `/api/requests/${requestId}/approve`,
      {},
      kiranToken,
    );
    expect(badApprove.status).toBe(403);

    // 7. Owner approves -> Active & Borrowed
    const approve = await callApi(
      handler,
      'POST',
      `/api/requests/${requestId}/approve`,
      { owner_note: 'Collect at Lab 2' },
      arjunToken,
    );
    expect(approve.status).toBe(200);
    expect(approve.data.request.status).toBe('Active');

    const resBorrowed = await callApi(handler, 'GET', `/api/resources/${dsaId}`);
    expect(resBorrowed.data.resource.availability).toBe('Borrowed');

    // 8. Borrower requests return
    const reqReturn = await callApi(
      handler,
      'POST',
      `/api/requests/${requestId}/request-return`,
      {},
      kiranToken,
    );
    expect(reqReturn.status).toBe(200);
    expect(reqReturn.data.request.status).toBe('Return Requested');

    // 9. Owner confirms return -> Returned, Available, +10 owner, +5 borrower
    const confirm = await callApi(
      handler,
      'POST',
      `/api/requests/${requestId}/confirm-return`,
      {},
      arjunToken,
    );
    expect(confirm.status).toBe(200);
    expect(confirm.data.request.status).toBe('Returned');

    const resAvailable = await callApi(handler, 'GET', `/api/resources/${dsaId}`);
    expect(resAvailable.data.resource.availability).toBe('Available');

    const arjunAfter = await callApi(handler, 'GET', '/api/auth/me', undefined, arjunToken);
    const kiranAfter = await callApi(handler, 'GET', '/api/auth/me', undefined, kiranToken);
    expect(arjunAfter.data.profile.trust_score).toBe(arjunBefore.trust_score + 10);
    expect(kiranAfter.data.profile.trust_score).toBe(kiran.trust_score + 5);

    // 10. Admin authorization check
    const studentAdmin = await callApi(handler, 'GET', '/api/admin/analytics', undefined, kiranToken);
    expect(studentAdmin.status).toBe(403);

    const adminLogin = await callApi(handler, 'POST', '/api/auth/login', {
      email: 'admin@bookloop.edu',
      password: 'BookLoop123!',
    });
    expect(adminLogin.data.profile.id).toBe(SEED_USERS.ADMIN);
    const adminRes = await callApi(
      handler,
      'GET',
      '/api/admin/analytics',
      undefined,
      adminLogin.data.token,
    );
    expect(adminRes.status).toBe(200);
    expect(adminRes.data.resources.length).toBeGreaterThanOrEqual(22);

    const titles = adminRes.data.resources.map((r) => r.title);
    expect(titles.some((t) => t.includes('Graphics Kit'))).toBe(true);
    expect(titles.some((t) => t.includes('Chemistry Lab Apron'))).toBe(true);
    expect(titles.some((t) => t.includes('Mini-Project'))).toBe(true);
  });
});
