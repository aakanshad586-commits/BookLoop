# BookLoop – Smart Campus Resource Sharing Platform

> **Share More. Spend Less. Learn Together.**

## 1. Project Title

**BookLoop – Smart Campus Resource Sharing Platform**

## 2. Hackathon Theme

**Campus & Industries: Building Smarter Ecosystems**

## 3. Problem Statement

College students frequently spend unnecessary money buying textbooks, scientific calculators, engineering graphics kits, chemistry lab aprons, project components, and study notes that peers on the same campus already own and rarely use. Without an organized campus-wide sharing system, students face:
- Repeated, unnecessary academic expenses every semester.
- Underutilization of high-value engineering and lab resources.
- Difficulty locating branch- and semester-specific study materials.
- Academic resource waste and fragmented peer coordination.

## 4. Proposed Solution

**BookLoop** connects students who have unused academic resources with peers who need them through a structured marketplace, an end-to-end borrowing and return verification workflow, a transparent **weighted intelligent matching algorithm**, a verified transaction-based **trust score** system, and campus impact & admin analytics dashboards.

## 5. Key Features

- **Landing Page & Problem Context**: Explains the campus problem, 4-step sharing flow, featured catalog, and real-record community impact snapshot.
- **Authentication & Profiles**: Student registration, login, logout, session persistence, profile management, and discoverable sample campus accounts on `/login` using real password authentication.
- **Resource Marketplace**: Searchable, filterable, and paginated catalog (22 seeded campus resources including textbooks, notes, calculators, engineering graphics kits, chemistry lab aprons, and mini-project materials) across 7 categories and 3 sharing modes (`Free lending`, `Paid rental`, `Donation`).
- **Add & Manage Resources**: Validated resource creation, safe image upload, owner-only editing, and safe deletion (blocked if an active borrowing exists).
- **Borrowing & Return Workflow**: Full 7-state lifecycle (`Pending`, `Approved`, `Rejected`, `Active`, `Return Requested`, `Returned`, `Cancelled`) with self-borrow prevention, duplicate request blocking, competing-request auto-rejection, automatic availability updates, and notifications.
- **Weighted Intelligent Matching Algorithm**: Deterministic 6-factor scoring excluding unavailable items, with normalized match percentages, factor badges, and human-readable explanations.
- **Verified Trust & Reputation System**: Read-only trust scores derived strictly from verified completed transactions (`+10` completed lending, `+5` confirmed on-time return) with duplicate-award prevention and audit logs.
- **Admin Dashboard & Community Impact**: Role-protected admin analytics (`403` enforced server-side and in RLS) with accessible Recharts visualizations, listing moderation reports, and transparent student savings calculations.

## 6. System Architecture & Technology Stack

- **Frontend:** React 19, Vite 6, TypeScript (strict), Tailwind CSS v4, React Router v7 (lazy route splitting), Lucide React, Recharts
- **Backend / Database:**
  - **Supabase Mode** (when `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` are set): Supabase Auth, PostgreSQL + RLS + `SECURITY DEFINER` RPCs, Supabase Storage
  - **Unified Node.js Server Mode** ([server/index.mjs](./server/index.mjs)): Serves both `/api/*` endpoints (`scrypt` password hashing, 24h Bearer sessions, auth rate limiting, safe file uploads, JSON persistence) and the built `dist/` SPA with history fallback for Render / standalone deployment
- **Testing:** Vitest + React Testing Library + `jsdom`

## 7. Database Schema & Security

Defined in [schema.sql](./supabase/schema.sql) and secured in [rls.sql](./supabase/rls.sql):
- Tables: `profiles`, `resources`, `borrow_requests`, `transactions`, `trust_logs`, `notifications`, `reports`.
- Integrity & Security: UUID PKs, FKs, `chk_no_self_borrow`, `uq_active_borrow_request`, `UNIQUE (user_id, transaction_id, reason_code)` on `trust_logs`, column-level `REVOKE SELECT (email)` from `anon`, and `SECURITY DEFINER` RPCs for state transitions.
- See [AUDIT_REPORT.md](./AUDIT_REPORT.md), [SECURITY_REPORT.md](./SECURITY_REPORT.md), and [PERFORMANCE_REPORT.md](./PERFORMANCE_REPORT.md) for detailed technical reports.

## 8. Weighted Matching Algorithm

Implemented in [matching.ts](./src/lib/matching.ts) as a transparent **weighted matching algorithm** (not a trained ML model):

| Matching Factor | Weight |
|---|---:|
| Title similarity | 30% |
| Subject match | 25% |
| Category match | 15% |
| Semester match | 15% |
| Branch match | 10% |
| Availability | 5% |

Scores are normalized (`0–100%`) over active specified factors, handling missing profile fields gracefully while excluding unavailable listings from recommendations.

## 9. Setup & Installation

```bash
git clone <your-repo-url>
cd bookloop
npm install
npm run dev
```

`npm run dev` starts both the local API server (`http://127.0.0.1:3001`) and Vite frontend (`http://localhost:5173`).

### Optional: Connect Supabase
Copy [.env.example](./.env.example) to `.env`, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (never expose `service_role` keys), and run [schema.sql](./supabase/schema.sql), [rls.sql](./supabase/rls.sql), and optionally [seed.sql](./supabase/seed.sql) in the Supabase SQL Editor.

## 10. Evaluator & Sample Account Access

See [DEMO_GUIDE.md](./DEMO_GUIDE.md) for the complete 20-step evaluator walkthrough. All seeded accounts on `/login` authenticate via real password verification (`BookLoop123!`):
- `priya@bookloop.edu` (Student A), `arjun@bookloop.edu` (Student B), `sneha@bookloop.edu`, `rohan@bookloop.edu`, and `admin@bookloop.edu` (Admin).

## 11. Testing

```bash
npm run lint   # TypeScript strict check
npm test       # Unit, React UI, and API workflow tests
npm run build  # Code-split production build
```

See [TESTING.md](./TESTING.md) for executed test results and the 20-scenario matrix.

## 12. Deployment

- **Render Web Service** (configured via [render.yaml](./render.yaml)):
  - Build Command: `npm install && npm run build`
  - Start Command: `npm start` (`node server/index.mjs`, serves both `/api/*` and `dist/` with SPA fallback)
  - Health Check: `/api/health`
- **Render Static Site Alternative**: If keeping Render as a Static Site with Supabase env vars, add a Render **Redirects/Rewrites** rule (`/*` → `/index.html`, Action: `Rewrite`) so deep-link refreshes like `/marketplace` do not return 404.
- **Vercel** (configured via [vercel.json](./vercel.json) with security headers & SPA rewrites when paired with Supabase env vars)
- **Live URL:** https://bookloop-rr35.onrender.com/

## 13. Limitations & Future Scope

- **Render Redeploy Pending:** Updating the live Render service from the earlier Static Site build to the new Web Service (`render.yaml`) is required for live `/api/*` and deep-link refreshes on `bookloop-rr35.onrender.com`.
- **Single-Node Local Store:** When running without Supabase, `server/data/db.json` is single-instance disk storage; configuring Supabase enables multi-instance PostgreSQL + cloud storage.
- **Future Scope:** Automated due-date email reminders via Supabase Edge Functions, peer-to-peer chat, and QR-code handover verification.
