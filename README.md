# My Cricket Manager

A complete, modern, responsive, multi-user personal cricket management web application for organizing local matches with friends and area teams. Built with React, Tailwind CSS, Node.js + Express, and MongoDB.

## Core Features

1. **Multi-User Authentication & Role-Based Access Control (RBAC)**
   - **Argon2id** password hashing, **HttpOnly** session cookies backed by persistent MongoDB `sessions`, CSRF token protection, rate limiting on auth endpoints, and password reset flow.
   - **5 Roles:** `Super Admin`, `Admin`, `Coach`, `Team Manager`, and `Player`, each with strict backend-enforced permissions, data isolation, and dedicated role dashboards.
   - **User & Role Management:** Create/edit/suspend/delete users, assign roles, link player records, and assign teams to Coaches & Team Managers.
2. **Player Management** — Auto-generated Player ID (`PLY-0001`), photo upload, role, batting/bowling styles, jersey number, duplicate detection, search & role filtering, and career profile modal.
3. **Team Management** — Auto-generated Team ID (`TEAM-0001`), team logo upload, reusable registered players (zero duplication), captain & wicketkeeper assignment, Playing XI selection, coach/manager assignment, and team statistics.
4. **Match Creation** — Auto-generated Match ID (`MAT-0001`), preset (`5`, `6`, `10`, `12`, `15`, `20`) and custom overs, configurable local match rules, toss winner & decision, playing squad selection, and same-team validation.
5. **Manual Cricket Score Calculator** — Large mobile-friendly scoring buttons (`0-6`, `Wide`, `No Ball`, `Bye`, `Leg Bye`, `Wicket`), automatic strike rotation, Free Hit tracking, maiden & economy calculation, automatic 2nd innings transition, Undo last delivery, Edit any past ball with full scorecard recalculation, Pause/Resume, and End Innings/Complete Match.
6. **Player Statistics & Match History** — Automatic batting & bowling career stats from completed matches, 7 leaderboards, searchable/filterable match history, full scorecards, and ball-by-ball commentary.

---

## Project Structure

```text
my-cricket-manager/
├── backend/
│   ├── config/db.js
│   ├── controllers/
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── rbacMiddleware.js
│   ├── models/
│   ├── routes/
│   ├── services/
│   │   ├── scoringEngine.js
│   │   └── statsService.js
│   ├── tests/
│   │   ├── scoringEngine.test.js
│   │   └── authAndRbac.test.js
│   ├── utils/
│   │   ├── activityLogger.js
│   │   ├── bootstrapAdmin.js
│   │   ├── migrateDatabase.js
│   │   └── password.js
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/api.js
│   │   └── App.jsx
└── README.md
```

---

## Prerequisites

- **Node.js** (v18 LTS or newer) & **npm**
- **MongoDB** (Local Community Server or MongoDB Atlas)

---

## Setup & Installation

### 1. Backend Setup

```bash
cd my-cricket-manager/backend
npm install
```

Copy `backend/.env.example` to `backend/.env` and configure your environment:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/my-cricket-manager
CORS_ORIGIN=http://localhost:5173
SESSION_TTL_HOURS=168
AUTH_RATE_LIMIT_MAX=25
ALLOW_LOCAL_RESET_PREVIEW=false
```

Run database index migration & optional cricket sample seed:

```bash
npm run migrate
npm run seed
```

Create your initial **Super Admin** account via environment variables (never commit real passwords):

```powershell
# PowerShell example
$env:ADMIN_NAME="Club Owner"
$env:ADMIN_EMAIL="owner@example.com"
$env:ADMIN_PASSWORD="StrongPassword123"
npm run bootstrap-admin
```

Run all backend tests (scoring engine + multi-role auth & RBAC):

```bash
npm test
```

Start the backend server:

```bash
npm run dev
```

### 2. Frontend Setup

```bash
cd my-cricket-manager/frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Production Deployment & Backups

1. **Environment Security:**
   - Set `NODE_ENV=production`, `ALLOW_LOCAL_RESET_PREVIEW=false`, and restrict `CORS_ORIGIN` to your exact frontend domain.
   - Use TLS/HTTPS (e.g., Nginx, Caddy, Render, or Cloudflare Tunnel) so `HttpOnly` cookies automatically set `Secure` (`COOKIE_SECURE=true` if behind TLS).
   - Use a strong authenticated `MONGODB_URI` (MongoDB Atlas or local MongoDB with auth enabled).
2. **Frontend Production Build:**
   - Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` if hosting the frontend separately, then run:
     ```bash
     cd frontend && npm run build
     ```
3. **Database Backups:**
   - Use `mongodump` to back up the entire database:
     ```bash
     mongodump --uri="mongodb://127.0.0.1:27017/my-cricket-manager" --out=./backups/backup-$(date +%F)
     ```
   - Or back up the local data directory `D:\cricket\mongodb-data` when `mongod` is stopped.

---

## Installable PWA (Desktop & Mobile)

The frontend builds into a Progressive Web Application (`dist/manifest.webmanifest` + Workbox `dist/sw.js`) with standalone display mode, cricket-themed app icons, offline fallback page (`/offline.html`), and automatic update detection.

### Production Single-Server Run (No Dev Server Needed)
1. Build the PWA frontend once:
   ```bash
   cd my-cricket-manager/frontend
   npm run build
   ```
2. Start the backend (which automatically serves `frontend/dist` and `/api` on port `5000`):
   ```bash
   cd ../backend
   npm start
   ```
   Or double-click `start-production.bat`.

### How to Install the App
> **Important:** Browsers require **HTTPS** (or `http://localhost` on desktop) to install a PWA.

- **Windows / macOS (Chrome or Edge):**
  1. Open the deployed HTTPS URL (or `http://localhost:5000` locally).
  2. Click the **Install App** button in the app sidebar/login page, or click the **Install** icon in the browser address bar.
  3. The app opens in its own standalone window with a desktop/Start Menu icon.
- **Android (Chrome or Edge):**
  1. Open the HTTPS URL in Chrome.
  2. Tap **Install App** in the top bar (or Chrome **⋮ Menu → Install app**).
- **iPhone & iPad (Safari):**
  1. Open the HTTPS URL in **Safari**.
  2. Tap the **Share** button → **Add to Home Screen** → **Add**.
- **Automatic Updates:** When a new build is deployed, the service worker detects the update and shows an **Update Available → Update** banner in the app.
