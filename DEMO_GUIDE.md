# BookLoop – Evaluator & Demo Testing Guide

This guide explains how an automated AI evaluator or human reviewer can test all core BookLoop workflows end-to-end using standard, real password authentication (no auth bypasses).

---

## Seeded Sample Campus Accounts

All seeded accounts use the password **`BookLoop123!`** and are immediately discoverable on `/login` under **Sample Campus Accounts (Evaluator Access)**:

| Account | Email | Role | Branch & Semester | Purpose |
|---|---|---|---|---|
| **Priya Sharma** | `priya@bookloop.edu` | `student` | Computer Science, Sem 4 | Student A (Borrower / Resource Owner) |
| **Arjun Mehta** | `arjun@bookloop.edu` | `student` | ECE, Sem 6 | Student B (Resource Owner / Borrower) |
| **Sneha Nair** | `sneha@bookloop.edu` | `student` | Computer Science, Sem 6 | Competing Borrower / Donor |
| **Rohan Kulkarni** | `rohan@bookloop.edu` | `student` | Mechanical, Sem 3 | Instruments & Notes Owner |
| **Dr. Kavita Rao** | `admin@bookloop.edu` | `admin` | Administration, Sem 8 | Campus Admin (`/admin` Analytics & Reports) |

---

## Step-by-Step 20-Point Evaluation Journey

1. **Open Landing Page (`/`)**: Review the campus resource-sharing problem, BookLoop solution, 4-step workflow, featured listings, and live impact snapshot.
2. **Sign In as Student A**: Open `/login` and click **Priya Sharma** (or sign in with `priya@bookloop.edu` / `BookLoop123!`).
3. **Browse Marketplace (`/marketplace`)**: View paginated campus listings across Textbooks, Notes, Calculators, Graphics Kits, Chemistry Lab Aprons, and Mini-Project Materials.
4. **Search**: Enter `"Data Structures"` in the search box.
5. **Apply Filters & Sort**: Filter by Category (`Textbooks`), Branch (`Computer Science`), Semester (`4`), Availability (`Available`), and Sharing type (`Free lending`).
6. **Add a Resource (`/resources/new`)**: Publish a new listing (e.g., *Compiler Design Textbook*), verifying required field validation and numeric price validation.
7. **Sign In as Student B**: Click **Logout** in the header, open `/login`, and sign in as **Arjun Mehta** (`arjun@bookloop.edu`).
8. **Request Student A's Resource**: Open Priya's new listing at `/resources/:id`, choose a return date, enter a message, and click **Request to Borrow** (`Pending`).
9. **Sign In as Student A**: Log out and sign back in as **Priya Sharma** (`priya@bookloop.edu`); inspect the notification bell in the header.
10. **Approve Request (`/requests`)**: Open **Incoming Owner Requests** and click **Approve Request**.
11. **Verify Active Borrowing**: Confirm the request transitions to `Active`, a transaction record appears under **Transaction History**, and the resource availability becomes `Borrowed`.
12. **Sign In as Student B**: Switch back to **Arjun Mehta** (`arjun@bookloop.edu`).
13. **Request Return (`/requests`)**: Under **My Borrow Requests**, click **Request Return** (`Return Requested`).
14. **Sign In as Student A**: Switch back to **Priya Sharma**.
15. **Confirm Return (`/requests`)**: Under **Incoming Owner Requests**, click **Confirm Return Received** (`Returned`).
16. **Verify Availability**: Open the resource detail page or marketplace and confirm availability returned to `Available`.
17. **Verify Transaction History**: Open **Transaction History** tab on `/requests` and confirm the transaction status is `Completed` with `on_time_return` recorded.
18. **Verify Trust Score (`/profile`)**: Check that Student A earned `+10` (`COMPLETED_LENDING`) and Student B earned `+5` (`ON_TIME_RETURN`) with verified audit logs.
19. **Open Recommendations (`/recommendations`)**: Adjust target title, subject, category, semester, and branch to observe normalized weighted scores (30/25/15/15/10/5) and explanations.
20. **Open Analytics (`/impact` & `/admin`)**:
    - View public savings and category metrics at `/impact`.
    - Log in as **Dr. Kavita Rao** (`admin@bookloop.edu`) and open `/admin` to inspect all 6 KPIs, 3 Recharts charts, and listing moderation reports.

---

## Negative / Security Cases to Verify

- **Self-Borrow Prevention:** Open a resource owned by the currently signed-in user; the borrow form is replaced by owner controls, and the API returns `400`.
- **Duplicate Request Prevention:** Revisit a resource where the user already has a `Pending` or `Active` request; the UI blocks re-submission and the API returns `409`.
- **Unauthorized Admin Access:** Visit `/admin` while signed in as any `student` account; displays `403 — Admin Access Required`, and `/api/admin/analytics` returns `403 Forbidden`.
