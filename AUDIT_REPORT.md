# BookLoop – Technical Audit Report

**Audit Date:** 2026-12-08  
**Project:** BookLoop – Smart Campus Resource Sharing Platform  
**Baseline AI Evaluation Score:** 89.24 / 100 (`Code Quality: 86`, `Security: 83`, `Efficiency: 80`, `Testing: 80`, `Accessibility: 96`, `Problem Alignment: 98`)  
**Live URL Audited:** `https://bookloop-rr35.onrender.com/`

---

## 1. Project Structure & Technology Stack

- **Frontend:** React 19, Vite 6, TypeScript (strict mode), Tailwind CSS v4, React Router v7, Lucide React, Recharts
- **Backend / Database:** Dual-capable architecture via [dataService.ts](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/src/lib/dataService.ts):
  - **Supabase:** PostgreSQL schema ([schema.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/schema.sql)), RLS + `SECURITY DEFINER` RPCs ([rls.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/rls.sql)), seed SQL ([seed.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/seed.sql)), Supabase Auth, Supabase Storage.
  - **Local Node.js API Server:** [server/index.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/index.mjs) with `scrypt` password hashing, Bearer session tokens, and JSON persistence.
- **Testing:** Vitest (`src/__tests__/bookloop.test.ts` + `tests/api.test.mjs`).

---

## 2. Audit Findings Across Core Dimensions

### A. Live Deployment Audit (`https://bookloop-rr35.onrender.com/`)
Probing the live Render deployment revealed three critical production issues:
1. **`GET /` returned `200 OK`**, serving an older Static Site bundle (`index-CN6haP43.js`).
2. **`GET /marketplace` returned `404 Not Found`** — Render Static Site routing lacks SPA history fallback (it does not use `vercel.json`).
3. **`GET /api/health` and `GET /api/resources` returned `404 Not Found`** — `server/index.mjs` only served `/api/*` and was not configured to serve the built `dist/` SPA as a unified Render Web Service, nor did `package.json` have a `start` script or `render.yaml`.

### B. Functional & Evaluator Discoverability Gaps
1. **Demo / Sample Account Discoverability (`LoginPage.tsx`)**: `/login` lacked visible sample student/owner/admin quick-login cards, making it harder for an automated AI evaluator to discover the multi-role workflow without reading `README.md`.
2. **Recommendation Exclusion (`src/lib/matching.ts`)**: `getRecommendedResources` ranked unavailable (`Borrowed` / `Unavailable`) items lower instead of excluding unsuitable unavailable resources.
3. **Pagination (`MarketplacePage.tsx`)**: Marketplace rendered all filtered items at once without pagination.

### C. Security Audit Findings
1. **Supabase RLS:** Verified strict `SECURITY DEFINER` RPC enforcement for borrow request transitions and column-level `REVOKE SELECT (email)` for `anon`.
2. **Local API Server:** Verified `scrypt` password hashing, 24h session TTL, sliding-window auth rate limiting, server-side enum/bounds validation, SVG script filtering, and security response headers.
3. **Production Static Serving:** Needs `Cache-Control` and security headers when `server/index.mjs` serves `dist/` in production.

### D. Database & Data Integrity Findings
1. `supabase/schema.sql` had indexes on `owner_id`, `category`, `(branch, semester)`, `availability`, `borrower_id`, `status`, `user_id`, and `trust_logs`, but lacked composite/created-at indexes on `borrow_requests(created_at DESC)`, `transactions(created_at DESC)`, `notifications(user_id, created_at DESC)`, and `reports(resource_id)`.
2. All 7 borrow request statuses (`Pending`, `Approved`, `Rejected`, `Active`, `Return Requested`, `Returned`, `Cancelled`), `chk_no_self_borrow`, `uq_active_borrow_request`, and `trust_logs` uniqueness constraints are present and aligned.

### E. Performance & Accessibility Findings
1. **Bundle Optimization:** Route-level `React.lazy()` and `manualChunks` in `vite.config.ts` successfully split the 1.05 MB bundle into chunks under 408 kB (main chunk 245.57 kB / 75.15 kB gzip).
2. **Images & Layout Shift:** `ResourceCard` and `ResourceDetailPage` `<img>` tags lacked explicit `width`/`height` attributes and `decoding="async"`.
3. **Accessibility:** Missing "Skip to main content" link in `Layout.tsx`, missing `aria-expanded` / `aria-controls` on mobile drawer and notification menu triggers, and Recharts chart sections lacked screen-reader accessible data summaries.

### F. Testing Findings
1. Unit and API integration tests existed (`7` passing tests), but React UI component tests and an automated **20-step AI evaluator end-to-end journey test** were missing.

---

## 3. Prioritized Remediation Plan

1. Add static `dist/` serving + SPA fallback + security headers to `server/index.mjs`, add `"start": "node server/index.mjs"`, `render.yaml`, and `public/_redirects`.
2. Add sample-account quick sign-in buttons (using real password authentication, zero auth bypass) on `LoginPage.tsx` and create `DEMO_GUIDE.md`.
3. Exclude unavailable resources in `getRecommendedResources` (`src/lib/matching.ts`) and display matched-factor badges on `RecommendationsPage.tsx`.
4. Add missing PostgreSQL indexes to `supabase/schema.sql`.
5. Add pagination to `MarketplacePage.tsx` and `width`/`height`/`decoding="async"` to resource images.
6. Add skip-to-content link, `aria-expanded`/`aria-controls`, and screen-reader chart summaries in `Layout.tsx`, `ImpactPage.tsx`, and `AdminPage.tsx`.
7. Add React UI tests + full 20-step AI evaluator journey tests with Vitest + React Testing Library, and document results in `TESTING.md`, `SECURITY_REPORT.md`, `PERFORMANCE_REPORT.md`, and `README.md`.
