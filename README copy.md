# BookLoop – Smart Campus Resource Sharing Platform

> **Share More. Spend Less. Learn Together.**

## 1. Project Title

**BookLoop – Smart Campus Resource Sharing Platform**

## 2. Hackathon Theme

**Campus & Industries: Building Smarter Ecosystems**

## 3. Problem Statement

College students frequently spend unnecessary money buying textbooks, scientific calculators, engineering instruments, lab equipment, project components, and study notes that peers on the same campus already own and rarely use. Without an organized campus-wide sharing system, students face:
- Repeated, unnecessary academic expenses every semester.
- Underutilization of high-value engineering and lab resources.
- Difficulty locating branch- and semester-specific study materials.
- Academic resource waste and fragmented informal coordination.

## 4. Proposed Solution
**BookLoop** connects students who have unused academic resources with peers who need them through a structured marketplace, an end-to-end borrowing and return verification workflow, a transparent **weighted intelligent matching algorithm**, a verified transaction-based **trust score** system, and campus impact & admin analytics dashboards.

## 5. Key Features

- **Landing Page & Problem Context**: Explains the campus problem, 4-step sharing flow, featured catalog, and real-record community impact snapshot.
- **Authentication & Profiles**: Student registration, login, logout, and profile management (name, college, branch, semester, bio) powered by Supabase Auth.
- **Resource Marketplace**: Searchable & filterable catalog across 7 categories (`Textbooks`, `Notes and study materials`, `Calculators`, `Engineering instruments`, `Lab equipment`, `Project components`, `Other academic resources`) and 3 sharing modes (`Free lending`, `Paid rental`, `Donation`).
- **Add & Manage Resources**: Validated resource creation, image upload via Supabase Storage, owner-only editing, and safe deletion.
- **Borrowing & Return Workflow**: Full lifecycle (`Pending` → `Approved`/`Active` → `Return Requested` → `Returned`, plus `Rejected` and `Cancelled`) with self-borrow prevention, duplicate request blocking, automatic availability updates, and notifications.
- **Weighted Intelligent Matching Algorithm**: Deterministic 6-factor scoring with normalized match percentages and human-readable explanations.
- **Verified Trust & Reputation System**: Read-only trust scores derived strictly from verified completed transactions (`+10` completed lending, `+5` confirmed on-time return) with duplicate-award prevention and audit logs.
- **Admin Dashboard & Community Impact**: Role-protected admin analytics with Recharts visualizations (`BarChart`, `AreaChart`), listing moderation reports, and transparent student savings estimates.

## 6. Technology Stack

- **Frontend**: React 19, Vite 6, TypeScript
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **Charts**: Recharts
- **Backend / Database / Auth / Storage**: Supabase (PostgreSQL, Row Level Security, Security-Definer RPCs, Supabase Auth, Supabase Storage)
- **Testing**: Vitest
- **Deployment**: Vercel (`vercel.json` SPA routing included)

## 7. System Architecture

```text
React + TypeScript UI (Pages & Components)
        │
        ▼
Unified Data Service (src/lib/dataService.ts)
   ├── Cloud Mode (when VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY are configured)
   │      ├── Supabase Auth (Registration / Login / Session)
   │      ├── Supabase PostgreSQL + RLS Policies + Security-Definer RPCs
   │      └── Supabase Storage (resource-images bucket)
   │
   └── Local Backend API (server/index.mjs — runs automatically via `npm run dev`)
          ├── Node.js HTTP API on http://127.0.0.1:3001 (/api/* proxy in Vite)
          ├── scrypt Password Hashing + Bearer Session Tokens
          └── Persistent JSON Store (server/data/db.json) + File Uploads (server/uploads/)
```

## 8. Database Schema

Defined in [schema.sql](./supabase/schema.sql) and secured in [rls.sql](./supabase/rls.sql):
- `profiles`: UUID PK (linked to `auth.users`), academic fields, read-only `trust_score`, `role` (`student` | `admin`).
- `resources`: UUID PK, `owner_id` FK, category/condition/sharing/availability constraints, indexed by owner, category, branch/semester, and availability.
- `borrow_requests`: UUID PK, `resource_id`, `borrower_id`, `owner_id`, 7-state status check, `chk_no_self_borrow`, partial unique index preventing duplicate active requests.
- `transactions`: UUID PK, unique `request_id` FK, `sharing_type`, `rental_price`, `due_date`, `completed_at`, `on_time_return`.
- `trust_logs`: UUID PK, unique `(user_id, transaction_id, reason_code)` preventing duplicate trust score awards.
- `notifications`: UUID PK, per-user notifications for requests, approvals, returns, and trust points.
- `reports`: UUID PK, listing moderation reports reviewed by admins.

## 9. Matching Algorithm and Weights

BookLoop uses a **Weighted Intelligent Matching Algorithm** (not a trained ML model) implemented in [matching.ts](./src/lib/matching.ts):

| Matching Factor | Weight |
|---|---:|
| Title similarity | 30% |
| Subject match | 25% |
| Category match | 15% |
| Semester match | 15% |
| Branch match | 10% |
| Availability | 5% |

Scores are normalized over active specified factors (`0–100%`), providing sensible recommendations even when some profile fields are missing, alongside a transparent explanation string.

## 10. Application Workflow

1. Student registers or signs in via `/register` or `/login`.
2. Student views personalized matches on `/dashboard` or searches `/marketplace`.
3. Student opens `/resources/:id` and submits **Request to Borrow** (`Pending`).
4. Resource owner opens `/requests` → **Approve Request** (`Active`, resource becomes `Borrowed`).
5. Borrower clicks **Request Return** (`Return Requested`).
6. Owner clicks **Confirm Return Received** (`Returned`, transaction `Completed`, resource returns to `Available`, trust points `+10` owner / `+5` borrower awarded).

## 11. Installation Instructions

```bash
git clone <your-repo-url>
cd bookloop
npm install
npm run dev
```

## 12. Environment Variable Setup

Copy [.env.example](./.env.example) to `.env`:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Setup steps in Supabase:
1. Create a Supabase project.
2. Run `supabase/schema.sql`, then `supabase/rls.sql`, then optionally `supabase/seed.sql` in the Supabase SQL Editor.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env` (and Vercel Environment Variables). Never expose `service_role` keys in the frontend.

## 13. Seeded Test Accounts (Optional)

If you run `supabase/seed.sql` in your Supabase SQL Editor, the following accounts are seeded (password: `BookLoop123!`):
- **Priya Sharma** (`priya@bookloop.edu`) — Student (Computer Science, Sem 4)
- **Arjun Mehta** (`arjun@bookloop.edu`) — Student (ECE, Sem 6)
- **Rohan Kulkarni** (`rohan@bookloop.edu`) — Student (Mechanical, Sem 3)
- **Sneha Nair** (`sneha@bookloop.edu`) — Student (Computer Science, Sem 6)
- **Dr. Kavita Rao** (`admin@bookloop.edu`) — **Admin** (Access to `/admin` analytics & moderation)

## 14. Testing Instructions

```bash
# Typecheck
npm run lint

# Run automated unit tests
npm test

# Production build check
npm run build
```

See [TESTING.md](./TESTING.md) for all 20 documented test scenarios.

## 15. Deployment Link

Deploy directly to Vercel (SPA rewrite configured in `vercel.json`):
- Build Command: `npm run build`
- Output Directory: `dist`
- Live Deployment URL: *Add your Vercel URL here after deploying*

## 16. Limitations and Future Improvements

- **Supabase Environment Required**: Authentication, listings, and transactions require `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to be configured.
- **Email/In-App Notifications**: Currently notifications are in-app; future work includes Supabase Edge Functions for email/push reminders before return due dates.
- **In-App Messaging & QR Handover**: Adding QR-code pickup/return verification and peer chat would further streamline physical campus exchanges.
