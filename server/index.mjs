import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createInitialDatabase,
  EXTRA_SEED_RESOURCES,
  hashPassword,
  verifyPassword,
} from './seedData.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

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

export function saveDb(db, dbPath = DB_PATH) {
  ensureDirs();
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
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

function enrichResources(resources, profiles) {
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  return resources.map((r) => {
    const owner = profileMap.get(r.owner_id);
    return {
      ...r,
      owner_name: owner?.name ?? 'Campus Student',
      owner_trust_score: owner?.trust_score ?? 50,
      owner_branch: owner?.branch ?? r.branch,
    };
  });
}

function enrichRequests(requests, resources, profiles) {
  const resMap = new Map(resources.map((r) => [r.id, r]));
  const profMap = new Map(profiles.map((p) => [p.id, p]));
  return requests.map((req) => {
    const r = resMap.get(req.resource_id);
    const borrower = profMap.get(req.borrower_id);
    const owner = profMap.get(req.owner_id);
    return {
      ...req,
      resource_title: r?.title ?? 'Academic Resource',
      resource_category: r?.category,
      resource_image: r?.image_url,
      resource_sharing_type: r?.sharing_type,
      resource_rental_price: r?.rental_price ?? 0,
      borrower_name: borrower?.name ?? 'Student',
      borrower_branch: borrower?.branch ?? '',
      borrower_trust_score: borrower?.trust_score ?? 50,
      owner_name: owner?.name ?? 'Owner',
      owner_trust_score: owner?.trust_score ?? 50,
    };
  });
}

function enrichTransactions(txs, resources, profiles) {
  const resMap = new Map(resources.map((r) => [r.id, r]));
  const profMap = new Map(profiles.map((p) => [p.id, p]));
  return txs.map((tx) => {
    const r = resMap.get(tx.resource_id);
    const borrower = profMap.get(tx.borrower_id);
    const owner = profMap.get(tx.owner_id);
    return {
      ...tx,
      resource_title: r?.title ?? 'Academic Resource',
      resource_category: r?.category,
      borrower_name: borrower?.name ?? 'Borrower',
      owner_name: owner?.name ?? 'Owner',
    };
  });
}

function getAuthUser(req, db) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const userId = db.sessions[token];
  if (!userId) return null;
  return db.profiles.find((p) => p.id === userId) ?? null;
}

export function createApiHandler(dbPath = DB_PATH) {
  return async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = url.pathname;
    const method = req.method || 'GET';

    try {
      // Serve uploaded images safely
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
        res.writeHead(200, { 'Content-Type': mime });
        return fs.createReadStream(filePath).pipe(res);
      }

      if (method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { ok: true });
      }

      const db = loadDb(dbPath);
      const user = getAuthUser(req, db);

      // AUTH
      if (method === 'GET' && pathname === '/api/auth/me') {
        return sendJson(res, 200, { profile: user });
      }

      if (method === 'POST' && pathname === '/api/auth/register') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const name = String(body.name || '').trim();
        const college = String(body.college || '').trim();
        const branch = String(body.branch || '').trim();
        const semester = Number(body.semester || 1);
        const bio = String(body.bio || '').trim();

        if (name.length < 2) return sendJson(res, 400, { error: 'Name must be at least 2 characters.' });
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return sendJson(res, 400, { error: 'Please enter a valid email address.' });
        }
        if (password.length < 6) {
          return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
        }
        if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
          return sendJson(res, 409, { error: 'An account with this email already exists.' });
        }

        const now = new Date().toISOString();
        const profile = {
          id: crypto.randomUUID(),
          name,
          email,
          college,
          branch,
          semester,
          bio,
          role: 'student',
          trust_score: 50,
          avatar_url: null,
          created_at: now,
          updated_at: now,
        };
        const token = crypto.randomBytes(32).toString('hex');
        db.profiles.push(profile);
        db.credentials[profile.id] = hashPassword(password);
        db.sessions[token] = profile.id;
        saveDb(db, dbPath);
        return sendJson(res, 201, { profile, token });
      }

      if (method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const profile = db.profiles.find((p) => p.email.toLowerCase() === email);
        if (!profile || !verifyPassword(password, db.credentials[profile.id])) {
          return sendJson(res, 401, { error: 'Invalid email or password.' });
        }
        const token = crypto.randomBytes(32).toString('hex');
        db.sessions[token] = profile.id;
        saveDb(db, dbPath);
        return sendJson(res, 200, { profile, token });
      }

      if (method === 'POST' && pathname === '/api/auth/logout') {
        const auth = req.headers.authorization || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
        if (token && db.sessions[token]) {
          delete db.sessions[token];
          saveDb(db, dbPath);
        }
        return sendJson(res, 200, { ok: true });
      }

      if (method === 'PATCH' && pathname === '/api/profiles/me') {
        if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
        const body = await readJsonBody(req);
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

      // PUBLIC IMPACT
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

      // RESOURCES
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
        const body = await readJsonBody(req);
        const dataUrl = String(body.dataUrl || '');
        const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|svg\+xml));base64,(.+)$/);
        if (!match) return sendJson(res, 400, { error: 'Invalid image upload payload.' });
        const mime = match[1];
        const ext = mime.includes('png')
          ? 'png'
          : mime.includes('webp')
            ? 'webp'
            : mime.includes('svg')
              ? 'svg'
              : 'jpg';
        const buf = Buffer.from(match[2], 'base64');
        if (buf.length > 2 * 1024 * 1024) {
          return sendJson(res, 400, { error: 'Image must be under 2 MB.' });
        }
        ensureDirs();
        const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
        fs.writeFileSync(path.join(UPLOAD_DIR, fileName), buf);
        return sendJson(res, 201, { url: `/api/uploads/${fileName}` });
      }

      if (method === 'POST' && pathname === '/api/resources') {
        if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
        const body = await readJsonBody(req);
        const now = new Date().toISOString();
        const created = {
          id: crypto.randomUUID(),
          owner_id: user.id,
          title: String(body.title || '').trim(),
          description: String(body.description || '').trim(),
          category: body.category,
          subject: String(body.subject || '').trim(),
          branch: String(body.branch || '').trim(),
          semester: Number(body.semester),
          condition: body.condition,
          sharing_type: body.sharing_type,
          rental_price: body.sharing_type === 'Paid rental' ? Number(body.rental_price) : 0,
          availability: body.availability || 'Available',
          image_url: String(body.image_url || '').trim(),
          created_at: now,
          updated_at: now,
        };
        if (created.title.length < 3) {
          return sendJson(res, 400, { error: 'Resource title must be at least 3 characters.' });
        }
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
        const body = await readJsonBody(req);
        db.resources[idx] = {
          ...db.resources[idx],
          title: String(body.title ?? db.resources[idx].title).trim(),
          description: String(body.description ?? db.resources[idx].description).trim(),
          category: body.category ?? db.resources[idx].category,
          subject: String(body.subject ?? db.resources[idx].subject).trim(),
          branch: String(body.branch ?? db.resources[idx].branch).trim(),
          semester: Number(body.semester ?? db.resources[idx].semester),
          condition: body.condition ?? db.resources[idx].condition,
          sharing_type: body.sharing_type ?? db.resources[idx].sharing_type,
          rental_price:
            (body.sharing_type ?? db.resources[idx].sharing_type) === 'Paid rental'
              ? Number(body.rental_price)
              : 0,
          availability: body.availability ?? db.resources[idx].availability,
          image_url: String(body.image_url ?? db.resources[idx].image_url).trim(),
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

      // BORROW REQUESTS
      if (method === 'GET' && pathname === '/api/requests') {
        if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
        const visible =
          user.role === 'admin'
            ? db.borrow_requests
            : db.borrow_requests.filter((r) => r.borrower_id === user.id || r.owner_id === user.id);
        const sorted = [...visible].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
        return sendJson(res, 200, {
          requests: enrichRequests(sorted, db.resources, db.profiles),
        });
      }

      if (method === 'POST' && pathname === '/api/requests') {
        if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
        const body = await readJsonBody(req);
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
        db.notifications.unshift({
          id: crypto.randomUUID(),
          user_id: resource.owner_id,
          title: 'New Borrow Request',
          message: `${user.name} requested to borrow "${resource.title}".`,
          type: 'request',
          related_request_id: created.id,
          is_read: false,
          created_at: now,
        });
        saveDb(db, dbPath);
        return sendJson(res, 201, {
          request: enrichRequests([created], db.resources, db.profiles)[0],
        });
      }

      if (method === 'POST' && pathname.match(/^\/api\/requests\/[^/]+\/(approve|reject|cancel|request-return|confirm-return)$/)) {
        if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
        const parts = pathname.split('/');
        const requestId = parts[3];
        const action = parts[4];
        const body = await readJsonBody(req);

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

          db.notifications.unshift({
            id: crypto.randomUUID(),
            user_id: r.borrower_id,
            title: 'Borrow Request Approved',
            message: `${user.name} approved your request for "${resource.title}".`,
            type: 'approval',
            related_request_id: r.id,
            is_read: false,
            created_at: now,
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
          db.notifications.unshift({
            id: crypto.randomUUID(),
            user_id: r.borrower_id,
            title: 'Borrow Request Declined',
            message: `Your request for "${resource?.title ?? 'resource'}" was declined.`,
            type: 'info',
            related_request_id: r.id,
            is_read: false,
            created_at: now,
          });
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
          db.notifications.unshift({
            id: crypto.randomUUID(),
            user_id: r.owner_id,
            title: 'Return Requested',
            message: `${user.name} requested to return "${resource?.title ?? 'resource'}".`,
            type: 'return',
            related_request_id: r.id,
            is_read: false,
            created_at: now,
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

          const award = (uid, code, pts, desc) => {
            if (db.trust_logs.some((l) => l.user_id === uid && l.transaction_id === tx.id && l.reason_code === code)) {
              return;
            }
            const p = db.profiles.find((item) => item.id === uid);
            if (!p) return;
            p.trust_score += pts;
            p.updated_at = now;
            db.trust_logs.unshift({
              id: crypto.randomUUID(),
              user_id: uid,
              transaction_id: tx.id,
              reason_code: code,
              points: pts,
              description: desc,
              created_at: now,
            });
            db.notifications.unshift({
              id: crypto.randomUUID(),
              user_id: uid,
              title: `Trust Score +${pts}`,
              message: desc,
              type: 'trust',
              related_request_id: r.id,
              is_read: false,
              created_at: now,
            });
          };

          const title = resource?.title ?? 'resource';
          award(r.owner_id, 'COMPLETED_LENDING', 10, `Earned +10 trust points for completing lending "${title}"`);
          if (isOnTime) {
            award(r.borrower_id, 'ON_TIME_RETURN', 5, `Earned +5 trust points for confirmed on-time return of "${title}"`);
          }
        }

        saveDb(db, dbPath);
        return sendJson(res, 200, {
          request: enrichRequests([r], db.resources, db.profiles)[0],
        });
      }

      // TRANSACTIONS, TRUST LOGS, NOTIFICATIONS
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
        return sendJson(res, 200, {
          logs: db.trust_logs.filter((l) => l.user_id === user.id),
        });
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

      // REPORTS
      if (method === 'POST' && pathname === '/api/reports') {
        if (!user) return sendJson(res, 401, { error: 'Authentication required.' });
        const body = await readJsonBody(req);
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

      // ADMIN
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
        const body = await readJsonBody(req);
        const rep = db.reports.find((r) => r.id === id);
        if (!rep) return sendJson(res, 404, { error: 'Report not found.' });
        rep.status = body.status;
        rep.updated_at = new Date().toISOString();
        saveDb(db, dbPath);
        return sendJson(res, 200, { ok: true });
      }

      return sendJson(res, 404, { error: 'API route not found.' });
    } catch (err) {
      return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
    }
  };
}

// Start HTTP server when executed directly
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.API_PORT || 3001);
  const server = http.createServer(createApiHandler());
  server.listen(port, '127.0.0.1', () => {
    console.log(`BookLoop local API server listening on http://127.0.0.1:${port}`);
  });
}
