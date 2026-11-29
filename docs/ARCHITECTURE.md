# System Architecture & Design Decisions

This document outlines the core architectural choices made in **School Class Management**, why they were selected, and what alternatives were considered.

---

## 1. Client-Server Boundary & Firestore Security
- **Decision:** All database reads and writes go exclusively through the Express REST API (`back/`) using `firebase-admin`. Cloud Firestore Security Rules are locked down in Production Mode (`allow read, write: if false;`), blocking all direct browser access.
- **Why:** Centralizes input validation, role-based authorization, and cross-collection integrity checks on the server so clients cannot tamper with grades, assignments, or other users' profiles from the browser.
- **Alternatives Considered:** Direct Firestore Client SDK reads/writes governed by complex Firestore Security Rules. Rejected because cross-document business rules (such as preventing assignment deletion when child grades exist or syncing denormalized fields atomically) are cleaner, easier to debug, and safer in Express.

---

## 2. NoSQL Data Modeling & Denormalization
- **Decision:** Data is modeled across four Firestore collections (`classes`, `users`, `assignments`, `grades`) following query-driven denormalization:
  - `users` (students) embed `{ id, name }` of their assigned class.
  - `assignments` embed `{ id, name }` of the class and `{ id, fullName }` of the teacher.
  - `grades` embed `{ id, fullName }` of the student and `{ id, className, subject, teacherId }` of the assignment.
- **Why:** Cloud Firestore does not support SQL `JOIN` queries. Embedding frequently displayed summary fields allows teacher gradebooks and student report cards to render from a single collection query without N+1 read overhead.
- **Alternatives Considered:** Strictly normalized foreign IDs only (relational style). Rejected due to excessive read latency and read-quota consumption when rendering class rosters and grade tables.

---

## 3. Referential Integrity (`db.batch()` & `409 Conflict`)
- **Decision:**
  - **Updates (`PUT /api/assignments/:id`):** Propagates updated class and subject names to all matching `grades` documents inside an atomic `db.batch()`.
  - **Deletions (`DELETE /api/assignments/:id`):** Queries `grades` first (`limit(1)`) and returns **`409 Conflict`** if any grades exist for that assignment.
- **Why:** Keeps denormalized grade copies synchronized when an assignment changes and protects academic records against accidental deletion or orphaned grades.
- **Alternatives Considered:** Cascade-deleting all student grades when an assignment is deleted. Rejected to prevent irreversible loss of student grade history from a single misclick.

---

## 4. Authentication & Role-Based Authorization
- **Decision:** Firebase Authentication (Email/Password) issues JWT ID tokens on the frontend, attached via `Authorization: Bearer <token>` on every API request. Express middleware (`verifyToken`, `requireTeacher`) verifies tokens with `admin.auth().verifyIdToken()` and enforces resource ownership (`teacher.id === req.user.uid`), mirrored by Vue Router navigation guards (`requiresAuth`, `guestOnly`, `role`) on the client.
- **Why:** Delegates password hashing and token lifecycle to Firebase Auth while enforcing strict role separation (`teacher` vs `student`) at both API and UI layers.
- **Alternatives Considered:** Custom JWT signing with `bcrypt` password storage in Firestore. Rejected to avoid maintaining custom password-reset and token-rotation infrastructure.

---

## 5. Dual-Layer Validation & Centralized Pinia State
- **Decision:** Input validation is enforced both in Vue forms (immediate UI feedback) and in Express endpoints (`400 Bad Request` for grades outside `1–10`, modules outside `1–5`, or mismatched class/subject pairs). Frontend state and authenticated `fetch` calls are centralized in two Pinia stores (`useAuthStore` and `useSchoolStore`).
- **Why:** Prevents invalid requests before network round-trips while guaranteeing server-side data integrity against direct API calls, and keeps `.vue` views clean and reactive.
- **Alternatives Considered:** Local component state with direct `fetch` calls inside each view. Rejected due to duplicated auth-header logic and stale state when navigating between views.
