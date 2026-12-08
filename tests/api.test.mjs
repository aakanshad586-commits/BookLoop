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
  req.socket = { remoteAddress: '127.0.0.1' };
  req.destroy = () => {};

  let statusCode = 200;
  let headers = {};
  let rawBody = '';

  const res = {
    writeHead(code, hdrs = {}) {
      statusCode = code;
      headers = hdrs;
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
    headers,
    data: rawBody ? JSON.parse(rawBody) : {},
  };
}

describe('BookLoop Local Backend API Comprehensive Workflows', () => {
  const tempFiles = [];
  const uploadedFiles = [];

  afterEach(() => {
    for (const file of tempFiles.splice(0)) {
      if (fs.existsSync(file)) fs.rmSync(file, { force: true });
    }
    for (const file of uploadedFiles.splice(0)) {
      if (fs.existsSync(file)) fs.rmSync(file, { force: true });
    }
  });

  it('enforces auth, profile security, resource CRUD, upload validation, and security headers', async () => {
    const dbFile = path.join(os.tmpdir(), `bookloop-crud-${Date.now()}.json`);
    tempFiles.push(dbFile);
    const handler = createApiHandler(dbFile);

    // Health check + security headers
    const health = await callApi(handler, 'GET', '/api/health');
    expect(health.status).toBe(200);
    expect(health.headers['X-Content-Type-Options']).toBe('nosniff');
    expect(health.headers['X-Frame-Options']).toBe('DENY');

    // SPA static serving check when dist/ is built
    if (fs.existsSync(path.resolve('dist/index.html'))) {
      const spaReq = new EventEmitter();
      spaReq.method = 'GET';
      spaReq.url = '/marketplace';
      spaReq.headers = {};
      let spaStatus = 0;
      let spaHeaders = {};
      await new Promise((resolve) => {
        const chunks = [];
        const spaRes = {
          writeHead(code, hdrs) {
            spaStatus = code;
            spaHeaders = hdrs;
          },
          write(chunk) {
            chunks.push(chunk);
          },
          end(chunk) {
            if (chunk) chunks.push(chunk);
            resolve();
          },
          on() {},
          once() {},
          emit() {},
        };
        void handler(spaReq, spaRes);
      });
      expect(spaStatus).toBe(200);
      expect(spaHeaders['Content-Type']).toContain('text/html');
    }

    // Register & duplicate rejection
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

    const dupEmail = await callApi(handler, 'POST', '/api/auth/register', {
      name: 'Kiran Duplicate',
      email: 'kiran@bookloop.edu',
      password: 'Password123',
      college: 'National Institute of Engineering',
      branch: 'Computer Science',
      semester: 4,
    });
    expect(dupEmail.status).toBe(409);

    // Profile update ignores trust_score and role tampering
    const profilePatch = await callApi(
      handler,
      'PATCH',
      '/api/profiles/me',
      {
        name: 'Kiran Patel Updated',
        college: 'National Institute of Engineering',
        branch: 'Computer Science',
        semester: 5,
        bio: 'Updated bio',
        trust_score: 9999,
        role: 'admin',
      },
      kiranToken,
    );
    expect(profilePatch.status).toBe(200);
    expect(profilePatch.data.profile.trust_score).toBe(50);
    expect(profilePatch.data.profile.role).toBe('student');

    // Reject invalid resource payload
    const badRes = await callApi(
      handler,
      'POST',
      '/api/resources',
      {
        title: 'Valid Title',
        description: 'Short',
        category: 'InvalidCategory',
        subject: 'Math',
        branch: 'Computer Science',
        semester: 4,
        condition: 'Good',
        sharing_type: 'Paid rental',
        rental_price: 0,
      },
      kiranToken,
    );
    expect(badRes.status).toBe(400);

    // Reject unsafe SVG upload
    const unsafeSvg = Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64');
    const badUpload = await callApi(
      handler,
      'POST',
      '/api/uploads',
      { dataUrl: `data:image/svg+xml;base64,${unsafeSvg}` },
      kiranToken,
    );
    expect(badUpload.status).toBe(400);

    // Valid PNG upload
    const pngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const goodUpload = await callApi(
      handler,
      'POST',
      '/api/uploads',
      { dataUrl: `data:image/png;base64,${pngB64}` },
      kiranToken,
    );
    expect(goodUpload.status).toBe(201);
    const uploadedName = path.basename(goodUpload.data.url);
    uploadedFiles.push(path.resolve('server/uploads', uploadedName));

    // Create, edit, unauthorized edit/delete, and owner delete
    const created = await callApi(
      handler,
      'POST',
      '/api/resources',
      {
        title: 'Discrete Mathematics Textbook',
        description: 'Rosen 8th edition textbook in clean condition for Sem 3.',
        category: 'Textbooks',
        subject: 'Discrete Mathematics',
        branch: 'Computer Science',
        semester: 3,
        condition: 'Like New',
        sharing_type: 'Free lending',
        rental_price: 0,
        availability: 'Available',
        image_url: goodUpload.data.url,
      },
      kiranToken,
    );
    expect(created.status).toBe(201);
    const resId = created.data.resource.id;

    const edited = await callApi(
      handler,
      'PATCH',
      `/api/resources/${resId}`,
      { sharing_type: 'Paid rental', rental_price: 45 },
      kiranToken,
    );
    expect(edited.status).toBe(200);
    expect(edited.data.resource.rental_price).toBe(45);

    const arjunLogin = await callApi(handler, 'POST', '/api/auth/login', {
      email: 'arjun@bookloop.edu',
      password: 'BookLoop123!',
    });
    const arjunToken = arjunLogin.data.token;

    const unauthDelete = await callApi(
      handler,
      'DELETE',
      `/api/resources/${resId}`,
      undefined,
      arjunToken,
    );
    expect(unauthDelete.status).toBe(403);

    const ownerDelete = await callApi(
      handler,
      'DELETE',
      `/api/resources/${resId}`,
      undefined,
      kiranToken,
    );
    expect(ownerDelete.status).toBe(200);

    // Logout invalidates token
    await callApi(handler, 'POST', '/api/auth/logout', {}, kiranToken);
    const afterLogout = await callApi(handler, 'GET', '/api/auth/me', undefined, kiranToken);
    expect(afterLogout.data.profile).toBeNull();
  });

  it(
    'executes complete borrow, competing auto-reject, reject, cancel, return, and trust score workflows',
    async () => {
      const dbFile = path.join(os.tmpdir(), `bookloop-flow-${Date.now()}.json`);
      tempFiles.push(dbFile);
      const handler = createApiHandler(dbFile);

      const priyaLogin = await callApi(handler, 'POST', '/api/auth/login', {
        email: 'priya@bookloop.edu',
        password: 'BookLoop123!',
      });
      const arjunLogin = await callApi(handler, 'POST', '/api/auth/login', {
        email: 'arjun@bookloop.edu',
        password: 'BookLoop123!',
      });
      const snehaLogin = await callApi(handler, 'POST', '/api/auth/login', {
        email: 'sneha@bookloop.edu',
        password: 'BookLoop123!',
      });
      const rohanLogin = await callApi(handler, 'POST', '/api/auth/login', {
        email: 'rohan@bookloop.edu',
        password: 'BookLoop123!',
      });

      const priyaToken = priyaLogin.data.token;
      const arjunToken = arjunLogin.data.token;
      const snehaToken = snehaLogin.data.token;
      const rohanToken = rohanLogin.data.token;

      const priyaInitial = priyaLogin.data.profile.trust_score;
      const arjunInitial = arjunLogin.data.profile.trust_score;
      const rohanInitial = rohanLogin.data.profile.trust_score;

      const dsaId = '22222222-2222-4222-8222-222222222201'; // owned by Arjun
      const drawId = '22222222-2222-4222-8222-222222222209'; // owned by Rohan

      // Self-borrowing blocked
      const selfReq = await callApi(
        handler,
        'POST',
        '/api/requests',
        { resource_id: dsaId, message: 'Self' },
        arjunToken,
      );
      expect(selfReq.status).toBe(400);

      // Priya & Sneha both request DSA
      const futureDue = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
      const priyaReq = await callApi(
        handler,
        'POST',
        '/api/requests',
        { resource_id: dsaId, message: 'Exam prep', requested_due_date: futureDue },
        priyaToken,
      );
      const snehaReq = await callApi(
        handler,
        'POST',
        '/api/requests',
        { resource_id: dsaId, message: 'Also need DSA' },
        snehaToken,
      );
      expect(priyaReq.status).toBe(201);
      expect(snehaReq.status).toBe(201);

      // Duplicate blocked
      const dupReq = await callApi(
        handler,
        'POST',
        '/api/requests',
        { resource_id: dsaId, message: 'Again' },
        priyaToken,
      );
      expect(dupReq.status).toBe(409);

      // Reject workflow awards 0 trust points
      const drawReq = await callApi(
        handler,
        'POST',
        '/api/requests',
        { resource_id: drawId, message: 'Need drafter' },
        priyaToken,
      );
      const rejected = await callApi(
        handler,
        'POST',
        `/api/requests/${drawReq.data.request.id}/reject`,
        { owner_note: 'In use' },
        rohanToken,
      );
      expect(rejected.status).toBe(200);
      expect(rejected.data.request.status).toBe('Rejected');
      const rohanMe = await callApi(handler, 'GET', '/api/auth/me', undefined, rohanToken);
      expect(rohanMe.data.profile.trust_score).toBe(rohanInitial);

      // Cancel workflow
      const cancelTarget = await callApi(
        handler,
        'POST',
        '/api/requests',
        { resource_id: drawId, message: 'Nevermind' },
        snehaToken,
      );
      const cancelled = await callApi(
        handler,
        'POST',
        `/api/requests/${cancelTarget.data.request.id}/cancel`,
        {},
        snehaToken,
      );
      expect(cancelled.status).toBe(200);
      expect(cancelled.data.request.status).toBe('Cancelled');

      // Approve Priya's DSA request -> Active, Borrowed, and Sneha's competing request auto-rejected
      const approved = await callApi(
        handler,
        'POST',
        `/api/requests/${priyaReq.data.request.id}/approve`,
        { owner_note: 'Lab 2' },
        arjunToken,
      );
      expect(approved.status).toBe(200);
      expect(approved.data.request.status).toBe('Active');

      const snehaReqs = await callApi(handler, 'GET', '/api/requests', undefined, snehaToken);
      const autoRejected = snehaReqs.data.requests.find((r) => r.id === snehaReq.data.request.id);
      expect(autoRejected.status).toBe('Rejected');

      // Deleting borrowed resource is blocked
      const delWhileBorrowed = await callApi(
        handler,
        'DELETE',
        `/api/resources/${dsaId}`,
        undefined,
        arjunToken,
      );
      expect(delWhileBorrowed.status).toBe(409);

      // Request return -> Confirm return -> Available + trust scores
      const retReq = await callApi(
        handler,
        'POST',
        `/api/requests/${priyaReq.data.request.id}/request-return`,
        {},
        priyaToken,
      );
      expect(retReq.data.request.status).toBe('Return Requested');

      const confirmed = await callApi(
        handler,
        'POST',
        `/api/requests/${priyaReq.data.request.id}/confirm-return`,
        {},
        arjunToken,
      );
      expect(confirmed.data.request.status).toBe('Returned');

      // Duplicate confirm blocked
      const dupConfirm = await callApi(
        handler,
        'POST',
        `/api/requests/${priyaReq.data.request.id}/confirm-return`,
        {},
        arjunToken,
      );
      expect(dupConfirm.status).toBe(409);

      const arjunAfter = await callApi(handler, 'GET', '/api/auth/me', undefined, arjunToken);
      const priyaAfter = await callApi(handler, 'GET', '/api/auth/me', undefined, priyaToken);
      expect(arjunAfter.data.profile.trust_score).toBe(arjunInitial + 10);
      expect(priyaAfter.data.profile.trust_score).toBe(priyaInitial + 5);
    },
    15_000,
  );

  it(
    'enforces report submission and admin-only moderation & analytics',
    async () => {
      const dbFile = path.join(os.tmpdir(), `bookloop-admin-${Date.now()}.json`);
      tempFiles.push(dbFile);
      const handler = createApiHandler(dbFile);

      const priyaLogin = await callApi(handler, 'POST', '/api/auth/login', {
        email: 'priya@bookloop.edu',
        password: 'BookLoop123!',
      });
      const adminLogin = await callApi(handler, 'POST', '/api/auth/login', {
        email: 'admin@bookloop.edu',
        password: 'BookLoop123!',
      });

      const priyaToken = priyaLogin.data.token;
      const adminToken = adminLogin.data.token;
      const drawId = '22222222-2222-4222-8222-222222222209';

      const rep = await callApi(
        handler,
        'POST',
        '/api/reports',
        { resource_id: drawId, reason: 'Outdated photo', details: 'Check condition' },
        priyaToken,
      );
      expect(rep.status).toBe(201);

      const nonAdminResolve = await callApi(
        handler,
        'PATCH',
        `/api/admin/reports/${rep.data.report.id}`,
        { status: 'Resolved' },
        priyaToken,
      );
      expect(nonAdminResolve.status).toBe(403);

      const badStatus = await callApi(
        handler,
        'PATCH',
        `/api/admin/reports/${rep.data.report.id}`,
        { status: 'InvalidStatus' },
        adminToken,
      );
      expect(badStatus.status).toBe(400);

      const adminResolve = await callApi(
        handler,
        'PATCH',
        `/api/admin/reports/${rep.data.report.id}`,
        { status: 'Resolved' },
        adminToken,
      );
      expect(adminResolve.status).toBe(200);

      const adminAnalytics = await callApi(
        handler,
        'GET',
        '/api/admin/analytics',
        undefined,
        adminToken,
      );
      expect(adminAnalytics.status).toBe(200);
      expect(adminAnalytics.data.resources.length).toBeGreaterThanOrEqual(22);
      expect(adminAnalytics.data.reports[0].status).toBe('Resolved');
      expect(adminLogin.data.profile.id).toBe(SEED_USERS.ADMIN);
    },
    15_000,
  );

  it('rate-limits excessive login attempts cleanly', async () => {
    const dbFile = path.join(os.tmpdir(), `bookloop-rl-${Date.now()}.json`);
    tempFiles.push(dbFile);
    const handler = createApiHandler(dbFile, { maxAuthRequests: 2, rateWindowMs: 60_000 });

    const r1 = await callApi(handler, 'POST', '/api/auth/login', {
      email: 'priya@bookloop.edu',
      password: 'wrong',
    });
    const r2 = await callApi(handler, 'POST', '/api/auth/login', {
      email: 'priya@bookloop.edu',
      password: 'wrong',
    });
    const r3 = await callApi(handler, 'POST', '/api/auth/login', {
      email: 'priya@bookloop.edu',
      password: 'wrong',
    });
    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
    expect(r3.status).toBe(429);
  });

  it(
    'completes the full 20-step AI evaluator journey end-to-end',
    async () => {
      const dbFile = path.join(os.tmpdir(), `bookloop-journey-${Date.now()}.json`);
      tempFiles.push(dbFile);
      const handler = createApiHandler(dbFile);

      // Step 1-2: Impact snapshot & login as Student A (Priya)
      const initialImpact = await callApi(handler, 'GET', '/api/impact');
      expect(initialImpact.status).toBe(200);

      const loginA = await callApi(handler, 'POST', '/api/auth/login', {
        email: 'priya@bookloop.edu',
        password: 'BookLoop123!',
      });
      expect(loginA.status).toBe(200);
      const tokenA = loginA.data.token;
      const trustABefore = loginA.data.profile.trust_score;

      // Step 3-6: Browse marketplace, search/filter, and Student A adds a new resource
      const market = await callApi(handler, 'GET', '/api/resources');
      expect(market.status).toBe(200);
      expect(
        market.data.resources.some(
          (r) => r.category === 'Textbooks' && r.title.includes('Data Structures'),
        ),
      ).toBe(true);

      const added = await callApi(
        handler,
        'POST',
        '/api/resources',
        {
          title: 'Compiler Design Textbook (Dragon Book)',
          description: 'Clean Aho-Lam-Sethi-Ullman compilers textbook for Sem 6 CS.',
          category: 'Textbooks',
          subject: 'Compiler Design',
          branch: 'Computer Science',
          semester: 6,
          condition: 'Like New',
          sharing_type: 'Free lending',
          rental_price: 0,
          availability: 'Available',
          image_url: '/images/resources/textbook-dsa.svg',
        },
        tokenA,
      );
      expect(added.status).toBe(201);
      const bookId = added.data.resource.id;

      // Step 7-8: Login as Student B (Arjun) and request Student A's resource
      const loginB = await callApi(handler, 'POST', '/api/auth/login', {
        email: 'arjun@bookloop.edu',
        password: 'BookLoop123!',
      });
      const tokenB = loginB.data.token;
      const trustBBefore = loginB.data.profile.trust_score;

      // Invalid action check: Student B cannot edit Student A's resource
      const unauthEdit = await callApi(
        handler,
        'PATCH',
        `/api/resources/${bookId}`,
        { title: 'Tampered Title' },
        tokenB,
      );
      expect(unauthEdit.status).toBe(403);

      // Invalid action check: Student A cannot self-borrow
      const selfBorrow = await callApi(
        handler,
        'POST',
        '/api/requests',
        { resource_id: bookId, message: 'Self borrow' },
        tokenA,
      );
      expect(selfBorrow.status).toBe(400);

      const due = new Date(Date.now() + 10 * 86400_000).toISOString().slice(0, 10);
      const borrowReq = await callApi(
        handler,
        'POST',
        '/api/requests',
        { resource_id: bookId, message: 'Need for compiler lab', requested_due_date: due },
        tokenB,
      );
      expect(borrowReq.status).toBe(201);
      const reqId = borrowReq.data.request.id;

      // Step 9-11: Login as Student A, verify notification, approve request, verify Active + Borrowed
      const notifsA = await callApi(handler, 'GET', '/api/notifications', undefined, tokenA);
      expect(notifsA.data.notifications.some((n) => n.related_request_id === reqId)).toBe(true);

      const approved = await callApi(
        handler,
        'POST',
        `/api/requests/${reqId}/approve`,
        { owner_note: 'Collect from CS Dept' },
        tokenA,
      );
      expect(approved.status).toBe(200);
      expect(approved.data.request.status).toBe('Active');

      const detailBorrowed = await callApi(handler, 'GET', `/api/resources/${bookId}`);
      expect(detailBorrowed.data.resource.availability).toBe('Borrowed');

      // Step 12-13: Student B requests return
      const reqReturn = await callApi(
        handler,
        'POST',
        `/api/requests/${reqId}/request-return`,
        {},
        tokenB,
      );
      expect(reqReturn.status).toBe(200);
      expect(reqReturn.data.request.status).toBe('Return Requested');

      // Step 14-18: Student A confirms return -> verify Available, Completed transaction, +10/+5 trust score
      const confirmed = await callApi(
        handler,
        'POST',
        `/api/requests/${reqId}/confirm-return`,
        {},
        tokenA,
      );
      expect(confirmed.status).toBe(200);
      expect(confirmed.data.request.status).toBe('Returned');

      const detailAvailable = await callApi(handler, 'GET', `/api/resources/${bookId}`);
      expect(detailAvailable.data.resource.availability).toBe('Available');

      const txHistory = await callApi(handler, 'GET', '/api/transactions', undefined, tokenB);
      expect(
        txHistory.data.transactions.some(
          (t) => t.request_id === reqId && t.status === 'Completed',
        ),
      ).toBe(true);

      const meA = await callApi(handler, 'GET', '/api/auth/me', undefined, tokenA);
      const meB = await callApi(handler, 'GET', '/api/auth/me', undefined, tokenB);
      expect(meA.data.profile.trust_score).toBe(trustABefore + 10);
      expect(meB.data.profile.trust_score).toBe(trustBBefore + 5);

      // Step 19-20: Verify updated impact analytics reflects completed transaction
      const finalImpact = await callApi(handler, 'GET', '/api/impact');
      expect(finalImpact.data.completedTransactionsCount).toBe(
        initialImpact.data.completedTransactionsCount + 1,
      );
    },
    15_000,
  );
});
