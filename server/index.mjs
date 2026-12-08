import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { enrichRequests, enrichResources, enrichTransactions } from './enrich.mjs';
import { createRateLimiter } from './rateLimit.mjs';
import {
  createInitialDatabase,
  EXTRA_SEED_RESOURCES,
  hashPassword,
  verifyPassword,
} from './seedData.mjs';
import {
  VALID_REPORT_STATUSES,
  validateRegistrationPayload,
  validateResourcePayload,
} from './validators.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const STATIC_MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function serveStaticIfAvailable(pathname, res) {
  if (!fs.existsSync(DIST_DIR)) return false;

  const cleanRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, cleanRel);
  if (!candidate.startsWith(DIST_DIR)) return false;

  const targetFile =
    fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(DIST_DIR, 'index.html');

  if (!fs.existsSync(targetFile)) return false;
  const ext = path.extname(targetFile).toLowerCase();
  const isImmutableAsset = targetFile.includes(`${path.sep}assets${path.sep}`);

  res.writeHead(200, {
    'Content-Type': STATIC_MIME_TYPES[ext] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cache-Control': isImmutableAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  fs.createReadStream(targetFile).pipe(res);
  return true;
}

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

/**
 * Loads the persistent JSON database and applies non-destructive seed upgrades.
 */
export function loadDb(dbPath = DB_PATH) {
  ensureDirs();
  if (!fs.existsSync(dbPath)) {
    const initial = createInitialDatabase();
    fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  if ((db.seed_version ?? 1) < 2) {
    const existingIds = new Set((db.resources || []).map((r) => r.id));
    for (const item of EXTRA_SEED_RESOURCES) {
      if (!existingIds.has(item.id)) {
        db.resources.push(item);
      }
    }
    db.seed_version = 2;
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
  }
  return db;
}

/**
 * Persists the database state to disk.
 */
export function saveDb(db, dbPath = DB_PATH) {
  ensureDirs();
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 4 * 1024 * 1024) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getBearerToken(req) {
  const auth = req.headers?.authorization || '';
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

function getAuthUser(req, db) {
  const token = getBearerToken(req);
  if (!token) return null;
  const entry = db.sessions[token];
  if (!entry) return null;

  const userId = typeof entry === 'string' ? entry : entry.userId;
  const expiresAt = typeof entry === 'string' ? Infinity : entry.expiresAt;
  if (Date.now() > expiresAt) {
    delete db.sessions[token];
    return null;
  }
  return db.profiles.find((p) => p.id === userId) ?? null;
}

function createSessionToken(db, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { userId, expiresAt: Date.now() + SESSION_TTL_MS };
  return token;
}

function pushNotification(db, { userId, title, message, type, relatedRequestId = null }) {
  db.notifications.unshift({
    id: crypto.randomUUID(),
    user_id: userId,
    title,
    message,
    type,
    related_request_id: relatedRequestId,
    is_read: false,
    created_at: new Date().toISOString(),
  });
}

function awardTrustPoints(db, { userId, transactionId, reasonCode, points, description, requestId }) {
  const duplicate = db.trust_logs.some(
    (l) => l.user_id === userId && l.transaction_id === transactionId && l.reason_code === reasonCode,
  );
  if (duplicate) return;

  const profile = db.profiles.find((p) => p.id === userId);
  if (!profile) return;

  const now = new Date().toISOString();
  profile.trust_score += points;
  profile.updated_at = now;
  db.trust_logs.unshift({
    id: crypto.randomUUID(),
    user_id: userId,
    transaction_id: transactionId,
    reason_code: reasonCode,
    points,
    description,
    created_at: now,
  });
  pushNotification(db, {
    userId,
    title: `Trust Score +${points}`,
    message: description,
    type: 'trust',
    relatedRequestId: requestId,
  });
}

async function handleAuthRoutes({ req, res, method, pathname, body, db, dbPath, user, isAuthAllowed }) {
  if (method === 'GET' && pathname === '/api/auth/me') {
    return sendJson(res, 200, { profile: user });
  }

  if (method === 'POST' && pathname === '/api/auth/register') {
    const clientKey = req.socket?.remoteAddress || 'local';
    if (!isAuthAllowed(`auth:${clientKey}`)) {
      return sendJson(res, 429, { error: 'Too many authentication attempts. Please wait a minute.' });
    }
    const { error, data } = validateRegistrationPayload(body);
    if (error) return sendJson(res, 400, { error });
    if (db.profiles.some((p) => p.email.toLowerCase() === data.email)) {
      return sendJson(res, 409, { error: 'An account with this email already exists.' });
    }

    const now = new Date().toISOString();
    const profile = {
      id: crypto.randomUUID(),
      name: data.name,
      email: data.email,
      college: data.college,
      branch: data.branch,
      semester: data.semester,
      bio: data.bio,
      role: 'student',
      trust_score: 50,
      avatar_url: null,
      created_at: now,
      updated_at: now,
    };
    const token = createSessionToken(db, profile.id);
    db.profiles.push(profile);
    db.credentials[profile.id] = hashPassword(data.password);
    saveDb(db, dbPath);
    return sendJson(res, 201, { profile, token });
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const clientKey = req.socket?.remoteAddress || 'local';
    if (!isAuthAllowed(`auth:${clientKey}`)) {
      return sendJson(res, 429, { error: 'Too many login attempts. Please wait a minute.' });
    }
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const profile = db.profiles.find((p) => p.email.toLowerCase() === email);
    if (!profile || !verifyPassword(password, db.credentials[profile.id])) {
      return sendJson(res, 401, { error: 'Invalid email or password.' });
    }
    const token = createSessionToken(db, profile.id);
    saveDb(db, dbPath);
    return sendJson(res, 200, { profile, token });
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    const token = getBearerToken(req);
    if (token && db.sessions[token]) {
      delete db.sessions[token];
      saveDb(db, dbPath);
    }
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'PATCH' && pathname === '/api/profiles/me') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const name = String(body.name || '').trim();
    const semester = Number(body.semester);
    if (name.length < 2) return sendJson(res, 400, { error: 'Name must be at least 2 characters.' });
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
      return sendJson(res, 400, { error: 'Semester must be between 1 and 8.' });
    }

    const idx = db.profiles.findIndex((p) => p.id === user.id);
    db.profiles[idx] = {
      ...db.profiles[idx],
      name,
      college: String(body.college || '').trim(),
      branch: String(body.branch || '').trim(),
      semester,
      bio: String(body.bio || '').trim(),
      updated_at: new Date().toISOString(),
    };
    saveDb(db, dbPath);
    return sendJson(res, 200, { profile: db.profiles[idx] });
  }

  return null;
}

function handleResourceRoutes({ res, method, pathname, body, db, dbPath, user }) {
  if (method === 'GET' && pathname === '/api/resources') {
    const sorted = [...db.resources].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    return sendJson(res, 200, { resources: enrichResources(sorted, db.profiles) });
  }

  if (method === 'GET' && pathname.startsWith('/api/resources/')) {
    const id = pathname.slice('/api/resources/'.length);
    const found = db.resources.find((r) => r.id === id);
    if (!found) return sendJson(res, 404, { error: 'Resource not found.' });
    return sendJson(res, 200, { resource: enrichResources([found], db.profiles)[0] });
  }

  if (method === 'POST' && pathname === '/api/uploads') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const dataUrl = String(body.dataUrl || '');
    const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|svg\+xml));base64,(.+)$/);
    if (!match) return sendJson(res, 400, { error: 'Invalid image upload payload.' });

    const mime = match[1];
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 2 * 1024 * 1024) {
      return sendJson(res, 400, { error: 'Image must be under 2 MB.' });
    }
    if (mime === 'image/svg+xml') {
      const svgText = buf.toString('utf8').toLowerCase();
      if (svgText.includes('<script') || svgText.includes('onload=')) {
        return sendJson(res, 400, { error: 'Unsafe SVG content is not permitted.' });
      }
    }

    const ext = mime.includes('png')
      ? 'png'
      : mime.includes('webp')
        ? 'webp'
        : mime.includes('svg')
          ? 'svg'
          : 'jpg';
    ensureDirs();
    const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, fileName), buf);
    return sendJson(res, 201, { url: `/api/uploads/${fileName}` });
  }

  if (method === 'POST' && pathname === '/api/resources') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const { error, data } = validateResourcePayload(body);
    if (error) return sendJson(res, 400, { error });

    const now = new Date().toISOString();
    const created = {
      id: crypto.randomUUID(),
      owner_id: user.id,
      ...data,
      created_at: now,
      updated_at: now,
    };
    db.resources.unshift(created);
    saveDb(db, dbPath);
    return sendJson(res, 201, { resource: enrichResources([created], db.profiles)[0] });
  }

  if (method === 'PATCH' && pathname.startsWith('/api/resources/')) {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const id = pathname.slice('/api/resources/'.length);
    const idx = db.resources.findIndex((r) => r.id === id);
    if (idx === -1) return sendJson(res, 404, { error: 'Resource not found.' });
    if (db.resources[idx].owner_id !== user.id && user.role !== 'admin') {
      return sendJson(res, 403, { error: 'Unauthorized: Only the resource owner can edit this listing.' });
    }

    const { error, data } = validateResourcePayload(body, db.resources[idx]);
    if (error) return sendJson(res, 400, { error });

    db.resources[idx] = {
      ...db.resources[idx],
      ...data,
      updated_at: new Date().toISOString(),
    };
    saveDb(db, dbPath);
    return sendJson(res, 200, { resource: enrichResources([db.resources[idx]], db.profiles)[0] });
  }

  if (method === 'DELETE' && pathname.startsWith('/api/resources/')) {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const id = pathname.slice('/api/resources/'.length);
    const target = db.resources.find((r) => r.id === id);
    if (!target) return sendJson(res, 404, { error: 'Resource not found.' });
    if (target.owner_id !== user.id && user.role !== 'admin') {
      return sendJson(res, 403, { error: 'Unauthorized: Only the resource owner can delete this listing.' });
    }
    const hasActive = db.borrow_requests.some(
      (r) =>
        r.resource_id === id &&
        ['Approved', 'Active', 'Return Requested'].includes(r.status),
    );
    if (hasActive) {
      return sendJson(res, 409, {
        error: 'Cannot delete a resource while a borrowing is active or awaiting return.',
      });
    }
    db.resources = db.resources.filter((r) => r.id !== id);
    saveDb(db, dbPath);
    return sendJson(res, 200, { ok: true });
  }

  return null;
}

function handleRequestWorkflow({ res, method, pathname, body, db, dbPath, user }) {
  if (method === 'GET' && pathname === '/api/requests') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const visible =
      user.role === 'admin'
        ? db.borrow_requests
        : db.borrow_requests.filter((r) => r.borrower_id === user.id || r.owner_id === user.id);
    const sorted = [...visible].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    return sendJson(res, 200, { requests: enrichRequests(sorted, db.resources, db.profiles) });
  }

  if (method === 'POST' && pathname === '/api/requests') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const resourceId = String(body.resource_id || '');
    const resource = db.resources.find((r) => r.id === resourceId);
    if (!resource) return sendJson(res, 404, { error: 'Resource not found.' });
    if (resource.owner_id === user.id) {
      return sendJson(res, 400, { error: 'You cannot borrow your own resource.' });
    }
    if (resource.availability !== 'Available') {
      return sendJson(res, 409, { error: 'This resource is currently not available for borrowing.' });
    }
    const duplicate = db.borrow_requests.some(
      (r) =>
        r.resource_id === resourceId &&
        r.borrower_id === user.id &&
        ['Pending', 'Approved', 'Active', 'Return Requested'].includes(r.status),
    );
    if (duplicate) {
      return sendJson(res, 409, {
        error: 'You already have an active or pending request for this resource.',
      });
    }

    const now = new Date().toISOString();
    const created = {
      id: crypto.randomUUID(),
      resource_id: resourceId,
      borrower_id: user.id,
      owner_id: resource.owner_id,
      status: 'Pending',
      message: String(body.message || '').trim(),
      requested_due_date: body.requested_due_date || null,
      owner_note: '',
      approved_at: null,
      return_requested_at: null,
      returned_at: null,
      created_at: now,
      updated_at: now,
    };
    db.borrow_requests.unshift(created);
    pushNotification(db, {
      userId: resource.owner_id,
      title: 'New Borrow Request',
      message: `${user.name} requested to borrow "${resource.title}".`,
      type: 'request',
      relatedRequestId: created.id,
    });
    saveDb(db, dbPath);
    return sendJson(res, 201, { request: enrichRequests([created], db.resources, db.profiles)[0] });
  }

  const actionMatch = pathname.match(
    /^\/api\/requests\/([^/]+)\/(approve|reject|activate|cancel|request-return|confirm-return)$/,
  );
  if (method !== 'POST' || !actionMatch) return null;
  if (!user) return sendJson(res, 401, { error: 'Authentication required.' });

  const [, requestId, action] = actionMatch;
  const r = db.borrow_requests.find((item) => item.id === requestId);
  if (!r) return sendJson(res, 404, { error: 'Borrow request not found.' });

  const resource = db.resources.find((resItem) => resItem.id === r.resource_id);
  const now = new Date().toISOString();

  if (action === 'approve') {
    if (r.owner_id !== user.id) {
      return sendJson(res, 403, { error: 'Only the resource owner can approve this request.' });
    }
    if (r.status !== 'Pending') {
      return sendJson(res, 409, { error: 'Only Pending requests can be approved.' });
    }
    if (!resource || resource.availability !== 'Available') {
      return sendJson(res, 409, { error: 'This resource is no longer available.' });
    }
    r.status = 'Active';
    r.owner_note = String(body.owner_note || '').trim();
    r.approved_at = now;
    r.updated_at = now;
    resource.availability = 'Borrowed';
    resource.updated_at = now;

    for (const other of db.borrow_requests) {
      if (other.resource_id === r.resource_id && other.id !== r.id && other.status === 'Pending') {
        other.status = 'Rejected';
        other.owner_note = 'Resource was approved for another student.';
        other.updated_at = now;
      }
    }

    db.transactions.unshift({
      id: crypto.randomUUID(),
      request_id: r.id,
      resource_id: r.resource_id,
      borrower_id: r.borrower_id,
      owner_id: r.owner_id,
      sharing_type: resource.sharing_type,
      rental_price: resource.rental_price,
      status: 'Active',
      due_date: r.requested_due_date,
      started_at: now,
      completed_at: null,
      on_time_return: null,
      created_at: now,
      updated_at: now,
    });
    pushNotification(db, {
      userId: r.borrower_id,
      title: 'Borrow Request Approved',
      message: `${user.name} approved your request for "${resource.title}".`,
      type: 'approval',
      relatedRequestId: r.id,
    });
  } else if (action === 'reject') {
    if (r.owner_id !== user.id) {
      return sendJson(res, 403, { error: 'Only the resource owner can reject this request.' });
    }
    if (r.status !== 'Pending') {
      return sendJson(res, 409, { error: 'Only Pending requests can be rejected.' });
    }
    r.status = 'Rejected';
    r.owner_note = String(body.owner_note || '').trim();
    r.updated_at = now;
    pushNotification(db, {
      userId: r.borrower_id,
      title: 'Borrow Request Declined',
      message: `Your request for "${resource?.title ?? 'resource'}" was declined.`,
      type: 'info',
      relatedRequestId: r.id,
    });
  } else if (action === 'activate') {
    if (r.owner_id !== user.id && r.borrower_id !== user.id) {
      return sendJson(res, 403, { error: 'Only transaction participants can activate this borrowing.' });
    }
    if (r.status !== 'Approved') {
      return sendJson(res, 409, { error: 'Only Approved requests can be marked Active.' });
    }
    r.status = 'Active';
    r.updated_at = now;
    if (resource) {
      resource.availability = 'Borrowed';
      resource.updated_at = now;
    }
  } else if (action === 'cancel') {
    if (r.borrower_id !== user.id) {
      return sendJson(res, 403, { error: 'Only the borrower can cancel this request.' });
    }
    if (r.status !== 'Pending' && r.status !== 'Approved') {
      return sendJson(res, 409, { error: 'Only Pending or Approved requests can be cancelled.' });
    }
    r.status = 'Cancelled';
    r.updated_at = now;
  } else if (action === 'request-return') {
    if (r.borrower_id !== user.id) {
      return sendJson(res, 403, { error: 'Only the borrower can request a return.' });
    }
    if (r.status !== 'Active') {
      return sendJson(res, 409, { error: 'Only Active borrowings can request a return.' });
    }
    r.status = 'Return Requested';
    r.return_requested_at = now;
    r.updated_at = now;
    const tx = db.transactions.find((t) => t.request_id === r.id);
    if (tx) {
      tx.status = 'Return Requested';
      tx.updated_at = now;
    }
    pushNotification(db, {
      userId: r.owner_id,
      title: 'Return Requested',
      message: `${user.name} requested to return "${resource?.title ?? 'resource'}".`,
      type: 'return',
      relatedRequestId: r.id,
    });
  } else if (action === 'confirm-return') {
    if (r.owner_id !== user.id) {
      return sendJson(res, 403, { error: 'Only the resource owner can confirm the return.' });
    }
    if (r.status !== 'Return Requested') {
      return sendJson(res, 409, { error: 'Return has not been requested yet.' });
    }
    const today = now.slice(0, 10);
    r.status = 'Returned';
    r.returned_at = now;
    r.updated_at = now;
    if (resource) {
      resource.availability = resource.sharing_type === 'Donation' ? 'Unavailable' : 'Available';
      resource.updated_at = now;
    }
    let tx = db.transactions.find((t) => t.request_id === r.id);
    if (!tx) {
      tx = {
        id: crypto.randomUUID(),
        request_id: r.id,
        resource_id: r.resource_id,
        borrower_id: r.borrower_id,
        owner_id: r.owner_id,
        sharing_type: resource?.sharing_type ?? 'Free lending',
        rental_price: resource?.rental_price ?? 0,
        status: 'Completed',
        due_date: r.requested_due_date,
        started_at: r.approved_at ?? r.created_at,
        completed_at: now,
        on_time_return: true,
        created_at: now,
        updated_at: now,
      };
      db.transactions.unshift(tx);
    }
    const isOnTime = !tx.due_date || today <= tx.due_date;
    tx.status = 'Completed';
    tx.completed_at = now;
    tx.on_time_return = isOnTime;
    tx.updated_at = now;

    const title = resource?.title ?? 'resource';
    awardTrustPoints(db, {
      userId: r.owner_id,
      transactionId: tx.id,
      reasonCode: 'COMPLETED_LENDING',
      points: 10,
      description: `Earned +10 trust points for completing lending "${title}"`,
      requestId: r.id,
    });
    if (isOnTime) {
      awardTrustPoints(db, {
        userId: r.borrower_id,
        transactionId: tx.id,
        reasonCode: 'ON_TIME_RETURN',
        points: 5,
        description: `Earned +5 trust points for confirmed on-time return of "${title}"`,
        requestId: r.id,
      });
    }
  }

  saveDb(db, dbPath);
  return sendJson(res, 200, { request: enrichRequests([r], db.resources, db.profiles)[0] });
}

function handleMiscAndAdmin({ res, method, pathname, body, db, dbPath, user }) {
  if (method === 'GET' && pathname === '/api/impact') {
    const completed = enrichTransactions(
      db.transactions.filter((t) => t.status === 'Completed'),
      db.resources,
      db.profiles,
    );
    return sendJson(res, 200, {
      resources: enrichResources(db.resources, db.profiles),
      completedTransactionsCount: completed.length,
      activeBorrowingsCount: db.transactions.filter(
        (t) => t.status === 'Active' || t.status === 'Return Requested',
      ).length,
      totalRequestsCount: db.borrow_requests.length,
      completedTransactions: completed,
      registeredUsersCount: db.profiles.length,
    });
  }

  if (method === 'GET' && pathname === '/api/transactions') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const visible =
      user.role === 'admin'
        ? db.transactions
        : db.transactions.filter((t) => t.borrower_id === user.id || t.owner_id === user.id);
    return sendJson(res, 200, {
      transactions: enrichTransactions(visible, db.resources, db.profiles),
    });
  }

  if (method === 'GET' && pathname === '/api/trust-logs') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    return sendJson(res, 200, { logs: db.trust_logs.filter((l) => l.user_id === user.id) });
  }

  if (method === 'GET' && pathname === '/api/notifications') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    return sendJson(res, 200, {
      notifications: db.notifications.filter((n) => n.user_id === user.id).slice(0, 20),
    });
  }

  if (method === 'POST' && pathname.match(/^\/api\/notifications\/[^/]+\/read$/)) {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const id = pathname.split('/')[3];
    const target = db.notifications.find((n) => n.id === id && n.user_id === user.id);
    if (target) {
      target.is_read = true;
      saveDb(db, dbPath);
    }
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'POST' && pathname === '/api/reports') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    const reason = String(body.reason || '').trim();
    if (reason.length < 3) {
      return sendJson(res, 400, { error: 'Please provide a reason for reporting this listing.' });
    }
    const now = new Date().toISOString();
    const report = {
      id: crypto.randomUUID(),
      resource_id: String(body.resource_id || ''),
      reporter_id: user.id,
      reason,
      details: String(body.details || '').trim(),
      status: 'Open',
      created_at: now,
      updated_at: now,
    };
    db.reports.unshift(report);
    saveDb(db, dbPath);
    return sendJson(res, 201, { report });
  }

  if (method === 'GET' && pathname === '/api/admin/analytics') {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    if (user.role !== 'admin') {
      return sendJson(res, 403, { error: 'Forbidden: Admin privileges required.' });
    }
    const resMap = new Map(db.resources.map((r) => [r.id, r]));
    const profMap = new Map(db.profiles.map((p) => [p.id, p]));
    return sendJson(res, 200, {
      profiles: db.profiles,
      resources: enrichResources(db.resources, db.profiles),
      requests: enrichRequests(db.borrow_requests, db.resources, db.profiles),
      transactions: enrichTransactions(db.transactions, db.resources, db.profiles),
      reports: db.reports.map((rep) => ({
        ...rep,
        resource_title: resMap.get(rep.resource_id)?.title ?? 'Unknown Resource',
        reporter_name: profMap.get(rep.reporter_id)?.name ?? 'Student',
      })),
    });
  }

  if (method === 'PATCH' && pathname.startsWith('/api/admin/reports/')) {
    if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
    if (user.role !== 'admin') {
      return sendJson(res, 403, { error: 'Forbidden: Only administrators can update report status.' });
    }
    const id = pathname.slice('/api/admin/reports/'.length);
    if (!VALID_REPORT_STATUSES.has(body.status)) {
      return sendJson(res, 400, { error: 'Invalid report status.' });
    }
    const rep = db.reports.find((r) => r.id === id);
    if (!rep) return sendJson(res, 404, { error: 'Report not found.' });
    rep.status = body.status;
    rep.updated_at = new Date().toISOString();
    saveDb(db, dbPath);
    return sendJson(res, 200, { ok: true });
  }

  return null;
}

/**
 * Creates the HTTP request handler for BookLoop's local API server.
 */
export function createApiHandler(dbPath = DB_PATH, options = {}) {
  const isAuthAllowed = createRateLimiter({
    windowMs: options.rateWindowMs ?? 60_000,
    maxRequests: options.maxAuthRequests ?? 40,
  });

  return async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = url.pathname;
    const method = req.method || 'GET';

    try {
      if (method === 'GET' && pathname.startsWith('/api/uploads/')) {
        const fileName = path.basename(pathname.slice('/api/uploads/'.length));
        const filePath = path.join(UPLOAD_DIR, fileName);
        if (!fileName || !fs.existsSync(filePath)) {
          return sendJson(res, 404, { error: 'Image not found' });
        }
        const ext = path.extname(fileName).toLowerCase();
        const mime =
          ext === '.png'
            ? 'image/png'
            : ext === '.jpg' || ext === '.jpeg'
              ? 'image/jpeg'
              : ext === '.webp'
                ? 'image/webp'
                : 'image/svg+xml';
        res.writeHead(200, {
          'Content-Type': mime,
          'X-Content-Type-Options': 'nosniff',
        });
        return fs.createReadStream(filePath).pipe(res);
      }

      if (method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { ok: true });
      }

      const body = ['POST', 'PATCH', 'PUT'].includes(method) ? await readJsonBody(req) : {};
      const db = loadDb(dbPath);
      const user = getAuthUser(req, db);
      const ctx = { req, res, method, pathname, body, db, dbPath, user, isAuthAllowed };

      if ((await handleAuthRoutes(ctx)) !== null) return;
      if (handleResourceRoutes(ctx) !== null) return;
      if (handleRequestWorkflow(ctx) !== null) return;
      if (handleMiscAndAdmin(ctx) !== null) return;

      if (method === 'GET' && !pathname.startsWith('/api/')) {
        if (serveStaticIfAvailable(pathname, res)) return;
      }

      return sendJson(res, 404, { error: 'API route not found.' });
    } catch (err) {
      return sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || process.env.API_PORT || 3001);
  const host = process.env.PORT ? '0.0.0.0' : '127.0.0.1';
  const server = http.createServer(createApiHandler());
  server.listen(port, host, () => {
    console.log(`BookLoop server listening on http://${host}:${port}`);
  });
}
