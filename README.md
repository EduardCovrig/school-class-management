# School Class Management 🎓

Welcome to **School Class Management**. The idea behind this platform was to rethink how everyday school administration and grading work: replacing cluttered spreadsheets with a fast, role-based web application where teachers manage subject assignments and gradebooks, and students track their academic progress in real time.

The goal was to build a clean, secure full-stack application with strict client-server boundaries, NoSQL data modeling, and zero unnecessary friction.

---

## 🌐 Live Demo

[School Class Management — Live Demo](https://eduardcovrig-gzhwhvbfc7hwhvf3.italynorth-01.azurewebsites.net)

| Class Dashboard |
| :---: |
| ![Class Dashboard](docs/classes.png) |

| Register | Grades |
| :---: | :---: |
| ![Register](docs/register.png) | ![Grades](docs/grades.png) |

---

## 📐 Architecture & Design Decisions
For a **detailed breakdown** of the NoSQL denormalization model, Firestore security rules, atomic batch updates, and rejected alternatives, see [Architecture Decisions](docs/ARCHITECTURE.md).

## 🚀 Key Features

### 👨‍🏫 For Teachers:
- **Teaching Assignments CRUD:** Create, edit, and delete class-subject pairings (`9A` through `12D`) with duplicate protection (`409 Conflict`).
- **Interactive Gradebook:** Record, update, and remove student grades (`1–10` scale across modules `1–5`) with automatic arithmetic average calculation.
- **Multi-Criteria Student Sorting:** Sort class rosters dynamically by grade average (ascending/descending), grade count, and alphabetical tie-breaking.
- **Class Directory:** Browse all classes and filter enrolled students by class from a dedicated overview page.
- **Data Integrity Guardrails:** Updating an assignment atomically syncs denormalized grade records via Firestore `db.batch()`, while deleting an assignment with existing grades is blocked (`409 Conflict`).

### 🎒 For Students:
- **Personal Gradebook:** View all enrolled subjects, module-by-module grades, per-subject averages, and overall GPA in one place.
- **Strict Data Isolation:** Students only see their own grades and class assignments, enforced both by Vue Router guards and backend JWT filtering.

---

## 🛠️ Tech Stack

This project is built using a decoupled client-server architecture:

- **Frontend:** Vue 3 (Composition API), Vite, Tailwind CSS v4, Vue Router, Pinia, Firebase Auth SDK.
- **Backend (REST API):** Node.js, Express, Firebase Admin SDK.
- **Database & Auth:** Google Cloud Firestore (NoSQL, Production Mode) & Firebase Authentication (Email/Password + JWT).
- **Tooling & Seeding:** `@faker-js/faker` for database seeding, Vite dev proxy for seamless local API routing.

---

## ⚙️ How to Run It Locally

To get **School Class Management** running on your machine, you'll need **Node.js (v22+)** and a **Firebase project** with Authentication (Email/Password) and Cloud Firestore enabled.

### 1. Backend API & Database Seed
1. Navigate to the `back/` folder:
   ```bash
   cd back
   npm install
   ```
   
2. Copy .env.example to .env:
  ```bash
  cp .env.example .env
  ```

3. Place your Firebase Admin private key (serviceAccountKey.json) inside back/ (ignored by Git) and fill in back/.env:
  ```bash
  PORT=3000
  FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json
  ```

4. Populate Firestore with the 16 classes (9A–12D), sample students, a demo teacher, and initial grades:
  ```bash
  npm run seed
  ```

5.Start the Express server:
  ```bash
  npm run dev
  ```
Starts on http://localhost:3000.

### 2. Frontend (Vue 3)
1. Open a new terminal and go to front/:
   ```bash
   cd front
   npm install
   ```
2. Start the Vite development server (pre-configured to proxy /api requests to http://localhost:3000):
  ```bash
  npm run dev
  ```
Available at http://localhost:5173.

## 👤 Test Accounts & Quick Start
You can sign in immediately using the pre-seeded accounts below (created automatically by npm run seed) or register new Teacher/Student accounts from /register:

| Role | Name | Email | Password | Pre-seeded Data |
| :--- | :--- | :--- | :--- | :--- |
| **Teacher** | Eduard Covrig Profesor | `eduardcovrigteacher@gmail.com` | `123456` | Assigned to 8 classes (`9A`–`10D`, Mathematics & Computer Science) with graded rosters across Modules 1–3 |
| **Student** | Eduard Covrig Elev | `eduardcovrigstudent@gmail.com` | `123456` | Enrolled in Class `9A` with grades recorded across Modules 1–3 |

**Teacher flow**: Sign in with the Teacher account → switch between your 8 assigned classes in /teacher, search students by name, sort by average, or add/edit grades → open /classes to inspect all 16 classes and search across the student directory.

**Student flow**: Sign in with the Student account → view your module-by-module breakdown (M1–M5), subject averages, and overall GPA.
