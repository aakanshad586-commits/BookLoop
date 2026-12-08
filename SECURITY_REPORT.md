# BookLoop – Security Review & Hardening Report

**Review Date:** 2026-12-08  
**Scope:** Frontend routing, Supabase PostgreSQL Row Level Security (RLS), `SECURITY DEFINER` RPCs, local Node.js backend API, file uploads, and deployment headers.

---

## 1. Authentication & Session Handling

- **Supabase Mode:** Uses official `@supabase/supabase-js` authentication (`signUp`, `signInWithPassword`, `signOut`, `getSession`). Only the public `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are referenced in frontend code ([supabaseClient.ts](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/src/lib/supabaseClient.ts)). Never exposes `service_role` keys.
- **Local Node.js API Mode:** Passwords are salted and hashed with `node:crypto` `scryptSync` (64-byte derived key, 16-byte random salt) and compared using `crypto.timingSafeEqual` ([seedData.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/seedData.mjs)).
- **Session Expiration:** Local API Bearer tokens (`32` random bytes) carry a strict **24-hour TTL** (`expiresAt`) and are invalidated server-side on `POST /api/auth/logout` ([server/index.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/index.mjs)).
- **Brute-Force Rate Limiting:** `POST /api/auth/login` and `POST /api/auth/register` are protected by a sliding-window rate limiter ([rateLimit.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/rateLimit.mjs)) returning `429 Too Many Requests` when exceeded.

---

## 2. Authorization & Role-Based Access Control (RBAC)

- **Protected Frontend Routes:** [App.tsx](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/src/App.tsx) wraps `/dashboard`, `/profile`, `/resources/new`, `/resources/:id/edit`, `/requests`, and `/admin` in `<ProtectedRoute>`, redirecting unauthenticated visitors to `/login`.
- **Server & Database Enforcement (Never Frontend-Only):**
  - **Admin Console (`/admin`):** [AdminPage.tsx](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/src/pages/AdminPage.tsx) enforces `user.role === 'admin'` (`403` panel), AND both `GET /api/admin/analytics` / `PATCH /api/admin/reports/:id` in [server/index.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/index.mjs) and `public.is_admin()` in [rls.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/rls.sql) reject non-admin callers with `403 Forbidden` / RLS denial.
  - **Resource Ownership:** `PATCH` and `DELETE` on `/api/resources/:id` and Supabase RLS policies (`auth.uid() = owner_id OR public.is_admin()`) strictly prevent students from editing or deleting another student's listings. Deletion is also blocked (`409 Conflict`) while an active borrowing is in progress.
  - **Borrowing Workflow Integrity:**
    - `chk_no_self_borrow` and API validation block self-borrowing (`400`).
    - Partial unique index `uq_active_borrow_request` and API checks block duplicate active/pending requests (`409`).
    - Direct client `UPDATE` on `borrow_requests` is disallowed in [rls.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/rls.sql); all state transitions run atomically inside `SECURITY DEFINER` RPCs (`approve_borrow_request`, `reject_borrow_request`, `cancel_borrow_request`, `request_resource_return`, `confirm_resource_return`) or authenticated server route checks.
  - **Transaction Privacy:** `transactions` `SELECT` policies and `GET /api/transactions` restrict visibility strictly to `borrower_id`, `owner_id`, or `admin`.

---

## 3. Trust Score & Profile Tampering Prevention

- **Read-Only Trust Scores:**
  - In [rls.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/rls.sql), `profiles` `UPDATE` policy enforces `role = (SELECT p.role ...)` and `trust_score = (SELECT p.trust_score ...)`.
  - In `PATCH /api/profiles/me` ([server/index.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/index.mjs)), only `name`, `college`, `branch`, `semester`, and `bio` are accepted — `trust_score` and `role` cannot be modified.
  - **Anonymous Email Protection:** `REVOKE SELECT ON public.profiles FROM anon` followed by `GRANT SELECT (id, name, college, branch, semester, bio, role, trust_score, avatar_url, created_at, updated_at) ON public.profiles TO anon` prevents unauthenticated email scraping via Supabase PostgREST.
  - **Anonymized Public Impact RPC:** `get_public_impact_stats()` (`SECURITY DEFINER`) exposes aggregate transaction counts and savings categories without exposing participant IDs, emails, or messages.
  - **Automatic Request Notifications Trigger:** `on_borrow_request_created` in [schema.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/schema.sql) creates owner notifications server-side without granting `INSERT` privileges on `notifications` to clients.
- **Duplicate Trust Award Prevention:** `trust_logs` enforces `UNIQUE (user_id, transaction_id, reason_code)` in PostgreSQL and matching checks in [server/index.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/index.mjs).

---

## 4. Input Validation, File Upload Safety & HTTP Headers

- **Dual-Layer Validation:** [validation.ts](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/src/lib/validation.ts) (frontend) and [validators.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/validators.mjs) (backend) validate title/description length, enum constraints (`category`, `condition`, `sharing_type`, `availability`, report `status`), semester bounds (`1..8`), and numeric `rental_price` (`> 0` and `<= 10000` for paid rentals).
- **Safe File Uploads:** `POST /api/uploads` restricts MIME types to `png`, `jpeg`, `jpg`, `webp`, and `svg+xml`, limits size to `< 2 MB`, sanitizes `path.basename` on `GET /api/uploads/:filename` to prevent path traversal, and rejects SVG uploads containing `<script` or `onload=` attributes.
- **HTTP Security Headers:** Configured in both [vercel.json](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/vercel.json) and [server/index.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/index.mjs):
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()` (in `vercel.json`)
  - `Cache-Control: no-store` on `/api/*` responses.
