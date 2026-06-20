# 🏥 HealthTrack Advanced v2.0
### Personal Health Monitoring System — SDG 3: Good Health & Well-Being

---

## Features
- 🔐 **User Authentication** — JWT-based register/login with bcrypt password hashing
- 🏠 **Dashboard** — Real-time health overview with abnormal vitals alerts
- 🏆 **Health Score** — AI-style score (0–100) with grade A/B/C/D and personalized advice
- 📈 **Trend Charts** — Line charts for BP, blood sugar, weight, heart rate (7/14/30 days)
- 💊 **Medications** — Full CRUD with activity logging and adherence tracking
- 📊 **Health Vitals** — Track BP, heart rate, blood sugar, weight, temperature, SpO2
- 🎯 **Health Goals** — Set and track personal wellness goals
- 📋 **Activity Log** — Complete medication intake history
- 🌙 **Dark / Light Mode** — System preference + manual toggle

---

## Setup

### Prerequisites
- Node.js v18+
- MySQL 8+

### Step 1 — Database
```bash
mysql -u root -p
SOURCE /path/to/healthtrack-advanced/config/schema.sql;
```

### Step 2 — Environment
Edit `.env`:
```
DB_PASSWORD=your_mysql_password
JWT_SECRET=any_random_secret_string
```

### Step 3 — Install & Run
```bash
cd healthtrack-advanced
npm install
npm start
```

Open → **http://localhost:3000/login.html**

---

## Project Structure
```
healthtrack-advanced/
├── server.js
├── package.json
├── .env
├── config/
│   ├── database.js
│   └── schema.sql
├── middleware/
│   └── auth.js
├── routes/
│   ├── auth.js
│   ├── medications.js
│   ├── vitals.js
│   ├── goals.js
│   └── healthscore.js
└── public/
    ├── login.html
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

## API Reference
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | /api/auth/register | ❌ | Create account |
| POST | /api/auth/login | ❌ | Sign in |
| GET  | /api/auth/me | ✅ | Get current user |
| GET/POST | /api/medications | ✅ | List / Add medications |
| PATCH/DELETE | /api/medications/:id | ✅ | Update / Delete |
| GET/POST | /api/medications/logs | ✅ | Adherence logs |
| GET/POST | /api/vitals | ✅ | Vitals CRUD |
| GET/POST/PATCH/DELETE | /api/goals | ✅ | Goals CRUD |
| GET | /api/healthscore | ✅ | Calculate health score |
| GET | /api/healthscore/trends | ✅ | Chart data |

## Tech Stack
HTML5 · CSS3 · JavaScript · Node.js · Express.js · MySQL · Chart.js · JWT · bcrypt
