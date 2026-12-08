# BookLoop – Testing Plan & Verification Guide

This document defines the 20 core test scenarios for **BookLoop – Smart Campus Resource Sharing Platform**, covering automated Vitest unit tests and browser/Supabase end-to-end verification.

## Automated Test Suite

Run the automated test suite locally:

```bash
npm test
```

Test file: `src/__tests__/bookloop.test.ts`

---

## Manual & End-to-End Test Scenarios

| # | Scenario | Steps | Expected Result |
|---:|---|---|---|
| 1 | **Registration and Login** | Open `/register`, fill name, email, password (≥ 6 chars), college, branch, semester, and submit. Then sign out and log back in at `/login`. | Account is created in Supabase Auth + `profiles` with initial 50 trust points, validation blocks invalid inputs, and login redirects to `/dashboard`. |
| 2 | **Logout** | Click **Logout** in the navigation header. | Session is cleared, protected routes (`/dashboard`, `/requests`, `/profile`) redirect to `/login`, and public landing/marketplace remain accessible. |
| 3 | **Add Resource** | Log in, open `/resources/new`, complete title, description, category, subject, branch, semester, condition, sharing type, price (if Paid rental), availability, and submit. | Required fields and numeric price (> 0 for Paid rental) are validated; resource is saved to PostgreSQL and immediately appears in `/marketplace` and `/resources/:id`. |
| 4 | **Edit Resource** | Open a resource owned by the logged-in user, click **Edit Resource**, modify title/price/availability, and save. | Updated details persist and display on `/resources/:id` and `/marketplace`. |
| 5 | **Delete Resource** | Open a resource owned by the logged-in user (without an active loan) and click **Delete Listing**. | Listing is removed from PostgreSQL and no longer appears in `/marketplace`. |
| 6 | **Search Resources** | Open `/marketplace` and type `"Data Structures"` or `"Casio"` in the search bar. | Displayed cards dynamically filter to matching titles/subjects/descriptions. |
| 7 | **Apply Filters & Sort** | Filter by Category (`Textbooks`), Branch (`Computer Science`), Semester (`4`), Availability (`Available`), Sharing type (`Free lending`), and change Sort order. | Card list and result count update accurately; **Reset Filters** restores the full catalog. |
| 8 | **Create Borrowing Request** | Log in as a student (e.g., `priya@bookloop.edu`), open another user's listing, enter a return date and message, and click **Request to Borrow**. | Request is created with status `Pending`, appears under **My Borrow Requests**, and owner receives a notification. |
| 9 | **Prevent Self-Borrowing** | Open a listing owned by the currently logged-in user. | Borrow form is replaced with owner management controls; RLS & service reject self-borrow attempts. |
| 10 | **Prevent Duplicate Requests** | Revisit a resource where the logged-in user already has a `Pending` or `Active` request. | Form is blocked with an informative status notice; DB unique index rejects duplicate active requests. |
| 11 | **Approve Request** | Log in as the resource owner, open `/requests` → **Incoming Owner Requests**, and click **Approve Request**. | Request transitions to `Active` via `approve_borrow_request` RPC, an active transaction is created, competing pending requests are rejected, and borrower receives a notification. |
| 12 | **Reject Request** | On a `Pending` incoming request, click **Reject**. | Request status becomes `Rejected`, borrower is notified, and zero trust points are awarded. |
| 13 | **Request Return** | Log in as the borrower, open `/requests` → **My Borrow Requests**, and click **Request Return** on an `Active` borrowing. | Request and transaction transition to `Return Requested`, and owner receives a return notification. |
| 14 | **Confirm Return** | Log in as the owner, open `/requests` → **Incoming Owner Requests**, and click **Confirm Return Received**. | Request becomes `Returned`, transaction becomes `Completed` with `completed_at` and `on_time_return` recorded. |
| 15 | **Update Availability** | Check the resource listing after Step 11 (Approve) and Step 14 (Confirm Return). | Resource availability changes from `Available` → `Borrowed` on approval, and back to `Available` (or `Unavailable` for Donations) on return confirmation. |
| 16 | **Update Trust Score** | Check owner's and borrower's `/profile` pages before and after Step 14 (Confirm Return). | Owner earns `+10` (`COMPLETED_LENDING`), borrower earns `+5` (`ON_TIME_RETURN`), `trust_logs` record exact reasons, and duplicate confirmations are blocked. |
| 17 | **Display Recommendations** | Open `/recommendations` (or `/dashboard`) and adjust title, subject, category, semester, and branch criteria. | Resources display normalized 0–100% match scores using the 30/25/15/15/10/5 weights with clear reason explanations. |
| 18 | **Display Analytics** | Open `/impact` (public) and log in as an admin (e.g., `admin@bookloop.edu`) to open `/admin`. | `/impact` displays real listing/transaction counts and transparent savings assumptions; `/admin` displays 6 KPIs and 3 Recharts charts (categories, most requested, demand trends). |
| 19 | **Verify Access Permissions** | Attempt to visit `/admin` as a student account, or attempt to edit/approve another user's resource/request. | `/admin` displays `403 — Admin Access Required`; data service and Supabase RLS reject unauthorized updates/approvals. |
| 20 | **Check Mobile Responsiveness** | Resize browser to mobile (`375px`), tablet (`768px`), and desktop (`1280px`). | Header collapses to accessible mobile drawer, cards stack cleanly, tables scroll horizontally without overflow, and all buttons remain tappable. |
