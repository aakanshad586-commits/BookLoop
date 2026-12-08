# BookLoop – Testing Plan & Actual Execution Results

This document records the automated test suites and manual verification matrix for **BookLoop – Smart Campus Resource Sharing Platform**.

---

## Automated Test Results (Executed Locally)

Command executed: `npm test` (`vitest run`)

| Test File | Tests | Passed | Duration | Scope Covered |
|---|---:|---:|---:|---|
| [src/__tests__/bookloop.test.ts](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/src/__tests__/bookloop.test.ts) | 3 | 3 | 15 ms | Input validation bounds, weighted matching algorithm (exact, partial, adjacent semester, related branch, missing profile, unavailable exclusion), enrichment helpers |
| [tests/api.test.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/tests/api.test.mjs) | 5 | 5 | 2,741 ms | Auth/rate limiting (`429`), security headers, SPA fallback, profile privilege-escalation protection, resource CRUD, unsafe SVG rejection, competing request auto-reject, reject/cancel/return/trust deduplication, admin moderation, and complete 20-step AI evaluator journey |
| [tests/ui.test.tsx](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/tests/ui.test.tsx) | 6 | 6 | 923 ms | `LandingPage` rendering, `LoginPage` sample account buttons, `MarketplacePage` search & pagination, `ResourceFormPage` validation errors, `AdminPage` `403` guard, `Layout` mobile drawer & skip-to-content accessibility (`jsdom` + React Testing Library) |
| **Total** | **14** | **14** | **3.68 s (test execution)** | **All automated tests passed** |

Typecheck (`npm run lint` / `tsc --noEmit`): **Passed** (exit code 0)  
Production build (`npm run build` / `tsc -b && vite build`): **Passed** (exit code 0, zero chunk warnings)

---

## 20-Scenario Verification Matrix

| # | Scenario | Verification Method | Status |
|---:|---|---|---|
| 1 | Registration and Login | `tests/api.test.mjs` (`POST /api/auth/register`, `POST /api/auth/login`) + `tests/ui.test.tsx` (`LoginPage`) | Passed |
| 2 | Logout & Session Invalidation | `tests/api.test.mjs` (`POST /api/auth/logout` -> `GET /api/auth/me` returns `null`) | Passed |
| 3 | Add Resource & Validation | `tests/api.test.mjs` + `tests/ui.test.tsx` (`ResourceFormPage`) + `bookloop.test.ts` | Passed |
| 4 | Edit Resource (Owner Only) | `tests/api.test.mjs` (`PATCH /api/resources/:id` succeeds for owner, `403` for non-owner) | Passed |
| 5 | Delete Resource & Active Loan Guard | `tests/api.test.mjs` (`409` while borrowed, `200` when idle, `403` for non-owner) | Passed |
| 6 | Search Resources | `tests/ui.test.tsx` (`MarketplacePage` search filter) | Passed |
| 7 | Apply Filters & Pagination | `tests/ui.test.tsx` (`MarketplacePage` `Next` pagination + search) | Passed |
| 8 | Create Borrowing Request | `tests/api.test.mjs` (`POST /api/requests` creates `Pending` + owner notification) | Passed |
| 9 | Prevent Self-Borrowing | `tests/api.test.mjs` (`400` returned when owner requests own resource) | Passed |
| 10 | Prevent Duplicate Requests | `tests/api.test.mjs` (`409` returned on duplicate pending/active request) | Passed |
| 11 | Approve Request & Competing Auto-Reject | `tests/api.test.mjs` (`Active` transition + competing `Pending` auto-rejected) | Passed |
| 12 | Reject Request (0 Trust Points) | `tests/api.test.mjs` (`Rejected` status, owner trust unchanged) | Passed |
| 13 | Request Return | `tests/api.test.mjs` (`Active` -> `Return Requested`) | Passed |
| 14 | Confirm Return | `tests/api.test.mjs` (`Return Requested` -> `Returned`, transaction `Completed`, duplicate confirm `409`) | Passed |
| 15 | Update Availability | `tests/api.test.mjs` (`Available` -> `Borrowed` -> `Available`) | Passed |
| 16 | Update Trust Score | `tests/api.test.mjs` (`+10` owner lending, `+5` borrower on-time return, duplicate blocked) | Passed |
| 17 | Weighted Recommendations | `src/__tests__/bookloop.test.ts` (30/25/15/15/10/5 weights, normalization, unavailable exclusion) | Passed |
| 18 | Community & Admin Analytics | `tests/api.test.mjs` (`/api/impact` & `/api/admin/analytics`) | Passed |
| 19 | Access Permissions & Rate Limiting | `tests/api.test.mjs` (`403` non-admin, `429` rate limit) + `tests/ui.test.tsx` (`403` on `AdminPage`) | Passed |
| 20 | End-to-End 20-Step Evaluator Journey | `tests/api.test.mjs` (`completes the full 20-step AI evaluator journey end-to-end`) | Passed |

---

## Live Deployment Verification (`https://bookloop-rr35.onrender.com/`)

- Probed `https://bookloop-rr35.onrender.com/` directly (`200 OK`, HTML `1,013 bytes`, serving the code-split Vite build with live Supabase URL configured).
- Probed `https://bookloop-rr35.onrender.com/marketplace` and `/api/health`: returned `404 Not Found` because the Render instance is currently configured as a Static Site without a `/* -> /index.html` Rewrite rule (or Web Service `npm start` from `render.yaml`).
- **Action needed in Render & Supabase:** Add a Render Static Site Rewrite (`/*` → `/index.html`, Action: `Rewrite`) OR deploy as a Render Web Service via `render.yaml`, and execute the updated [schema.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/schema.sql) and [rls.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/rls.sql) in Supabase so `on_borrow_request_created`, `get_public_impact_stats()`, and `activate_borrow_request()` are active.
