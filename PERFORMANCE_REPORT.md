# BookLoop – Performance Optimization Report

**Measurement Date:** 2026-12-08  
**Build Tool:** Vite 6.4.6 (`tsc -b && vite build`)

---

## 1. Production Bundle Optimization

### Before Optimization (Single Monolithic Chunk)
- `dist/assets/index-*.js`: **1,055.25 kB** (`288.13 kB` gzip) — triggered Vite `> 500 kB` chunk warning because React, React Router, Recharts, Supabase, Lucide icons, and all 12 route pages loaded in one initial payload.

### After Optimization (`React.lazy` + Rollup `manualChunks`)
Measured directly from `npm run build` (`vite v6.4.6`, `2084 modules transformed`, zero chunk-size warnings):

| Output Asset | Raw Size | Gzip Size | Role |
|---|---:|---:|---|
| `index.html` | 1.02 kB | 0.54 kB | Entry document |
| `index-*.css` | 38.48 kB | 7.36 kB | Tailwind CSS v4 styles |
| `index-*.js` | **246.12 kB** | **75.35 kB** | Core shell & router (**-76.7% initial JS**) |
| `vendor-react-*.js` | 51.75 kB | 18.21 kB | React, ReactDOM, React Router |
| `vendor-icons-*.js` | 19.88 kB | 4.30 kB | Lucide React icons |
| `vendor-supabase-*.js` | 232.04 kB | 60.58 kB | Supabase client SDK |
| `vendor-charts-*.js` | 407.26 kB | 111.42 kB | Recharts (lazy-loaded only on `/impact` & `/admin`) |
| Route chunks (12 pages) | 2.72–13.37 kB each | 1.14–3.46 kB each | On-demand route bundles |

---

## 2. Database & API Efficiency Improvements

1. **Scoped Supabase Lookups ([dataService.ts](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/src/lib/dataService.ts)):**
   - Replaced full-table `resources` and `profiles` queries in `getRequestsForUser`, `getTransactionsForUser`, and `listResources` with `.in('id', uniqueIds)` and explicit column projections (`id, title, category, image_url, sharing_type, rental_price` and `id, name, branch, trust_score`).
   - Added early returns when request/transaction arrays are empty to avoid unnecessary round-trips.
2. **PostgreSQL Indexing ([schema.sql](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/supabase/schema.sql)):**
   - Added `idx_requests_created_at`, `idx_transactions_created_at`, `idx_notifications_user_created`, and `idx_reports_resource` alongside existing owner, category, branch/semester, availability, status, and trust-log indexes.
3. **Marketplace Pagination ([MarketplacePage.tsx](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/src/pages/MarketplacePage.tsx)):**
   - Paginates results at `PAGE_SIZE = 9` items per page with automatic reset to page 1 on search/filter changes, capping rendered card DOM nodes.
4. **Asset & Image Optimization:**
   - All 22 resource illustrations are lightweight local SVGs (`1.6–2.0 kB` each) with `loading="lazy"`, `decoding="async"`, and explicit `width={600} height={260}` dimensions to prevent Cumulative Layout Shift (CLS).
   - Static `/assets/*` files served by [server/index.mjs](file:///c:/Users/aakan/OneDrive/Desktop/Prompt%20War/server/index.mjs) set `Cache-Control: public, max-age=31536000, immutable`.
5. **Memory Leak Prevention:**
   - Data-fetching `useEffect` hooks guard async state updates with `let active = true` cleanup flags across `LandingPage`, `DashboardPage`, `MarketplacePage`, `ResourceDetailPage`, `ResourceFormPage`, `RecommendationsPage`, and `ImpactPage`.
