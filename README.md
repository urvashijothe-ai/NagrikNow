# NagrikNow

**Your City. Your Facilities. Your Convenience.**  
Smart Public Infrastructure & Climate Resilience Platform (Hackathon-Ready Full-Stack Project)

> **Important Demo Notice:** All initial Indore and Ujjain facilities, sample complaints, verification records, weather fallback values, and gap analysis metrics are clearly labeled **DEMO / SAMPLE DATA** for demonstration purposes. They are not official municipal statistics or field-verified records.

---

## Core Features

- **3 Civic Pillars:** Discover → Verify → Improve
- **10 Facility Categories** across Indore (14) and Ujjain (10):
  Public Toilets, Drinking Water Points, Parks and Green Spaces, Public Resting Spaces, Wheelchair Accessible Facilities, Public Shelters, Bus Shelters, Public Help Points, Public Charging Points, Cooling Centres
- **Transparent Facility Health Score:**
  `Cleanliness (30%) + Functionality (30%) + Accessibility (20%) + Maintenance (20%)`
- **Verification Freshness Badges:** Recently verified (≤14 days), Verification due (15–45 days), Outdated information (>45 days)
- **Interactive Leaflet + OpenStreetMap Explorer:** Custom health-score pins, map/split/list toggle, city/category/status/freshness filters, directions link, offline tile-error fallback
- **NeedNow Rule-Based Finder:** Instant need-based matching (water, toilet, wheelchair access, shade, cooling centre, rain shelter) with zero paid AI APIs
- **Climate Resilience Hub:** Heat Safety, Rain Safety (with waterlogging reports), Green City + free Open-Meteo weather with clearly labeled demo fallback
- **QR Code Verification:** Free `qrcode` generation, downloadable PNGs, demo scan selector, 24-hour duplicate verification protection, citizen reward points (+15 pts)
- **Citizen Issue Reporting:** Optional photo upload (`multer`), full status lifecycle (`Submitted → Under Review → Assigned → In Progress → Resolved → Rejected`), tracking IDs, +10 reward points
- **Role-Based Dashboards:**
  - **Citizen Dashboard:** Profile, saved facilities, complaints, verifications, points, badges, notifications, activity history
  - **Operator Panel:** Scoped strictly to assigned facilities, condition updates, maintenance requests, complaint management
  - **Admin Console:** Live JSON-computed KPIs, Recharts analytics, facility CRUD & operator assignment, operator creation, complaint review
- **City Gap Analysis:** Underserved zones, category coverage bar chart, citizen issue pie chart, unverified/outdated facility list, maintenance backlog
- **Nagrik AI Assistant:** Floating rule-based bilingual (English & Hindi) chatbot reading live local JSON data — zero API keys required
- **English / Hindi Toggle:** One-click language switching across navigation, hero, labels, and assistant

---

## Tech Stack (Zero External DB, Zero Paid APIs)

- **Frontend:** React 18, Vite, React Router, Leaflet + OpenStreetMap, Recharts, Lucide React, Framer Motion, `qrcode`, Responsive Vanilla CSS
- **Backend:** Node.js, Express, `bcryptjs`, `jsonwebtoken`, `multer`, `cors`
- **Storage:** Atomic persistent local JSON files inside `backend/data/`

---

## Demo Login Credentials

> Operator and Admin accounts cannot be created through public signup.

| Role | City | Email | Password |
|---|---|---|---|
| **Admin** | Indore & Ujjain | `admin@nagriknow.demo` | `Admin@123` |
| **Operator** | Indore | `indore.operator@nagriknow.demo` | `Operator@123` |
| **Operator** | Ujjain | `ujjain.operator@nagriknow.demo` | `Operator@123` |
| **Citizen** | Indore | `aarav@nagriknow.demo` | `Citizen@123` |
| **Citizen** | Ujjain | `priya@nagriknow.demo` | `Citizen@123` |

---

## Quick Start on Windows

### Option 1: One-Click (Recommended)
1. Install **Node.js LTS** (v18+ or v20+) from https://nodejs.org/
2. Extract `NagrikNow_Complete_Project.zip` to a folder (e.g., `C:\NagrikNow`)
3. Double-click **`START.bat`**
4. Wait a few seconds — it installs dependencies (first run only), starts both backend and frontend, and opens **http://localhost:5173**

### Option 2: Manual Commands
```bat
cd NagrikNow
cd backend
npm install
npm start
```
In a second terminal:
```bat
cd NagrikNow\frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.  
Backend API runs at **http://localhost:5000** (`/api/health`).

### Reset Demo Data
To restore the initial seeded JSON files at any time:
```bat
cd backend
npm run seed
```

---

## Project Structure

```text
NagrikNow/
├── backend/
│   ├── data/                # Persistent JSON files (auto-seeded on start)
│   ├── uploads/             # Optional citizen complaint images
│   ├── src/
│   │   ├── assistant.js     # Bilingual EN/HI rule-based Nagrik AI
│   │   ├── auth.js          # JWT & role-based access middleware
│   │   ├── db.js            # Atomic JSON file read/write helper
│   │   ├── seed.js          # Indore & Ujjain demo seed generator
│   │   ├── server.js        # Express REST API server
│   │   └── utils.js         # Health score, freshness, badges helpers
│   └── package.json
├── frontend/
│   ├── public/images/       # Generated civic hero photograph
│   ├── src/
│   │   ├── components/      # Navbar, Footer, Badges, FacilityCard, NagrikAI, QRCodeCard
│   │   ├── context/         # AppContext (Auth, Language EN/HI, Toasts)
│   │   ├── i18n/            # English & Hindi translations
│   │   ├── lib/             # API client & shared constants
│   │   ├── pages/           # All 12 application views
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── START.bat
```
