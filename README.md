# KRED - AI-Powered Financial Intelligence SaaS

KRED is a production-ready, premium SaaS financial intelligence platform designed to help users understand the long-term compounding impact of their daily spending decisions.

Instead of simple expense logging, KRED analyzes transactions, evaluates future opportunity costs, simulates alternative wealth paths, and measures retirement readiness utilizing AI models.

## 🚀 Key Features

*   **Secure Session Authentication:** JWT sessions, bcrypt password hashing, and simulated Google OAuth authentication.
*   **Expense Manager:** Full CRUD expense logging with filter tags and descriptions.
*   **Intelligence Dashboard:** Rich visual summaries displaying monthly metrics (Income, Expenses, Savings Rate, Retirement Score) alongside Recharts visualizations.
*   **Opportunity Cost Calculator:** Compares daily cash outflow against compound investment growth.
*   **Micro Life Simulator:** Visual side-by-side comparison of Current Path vs Optimized Path compounding over 30 years.
*   **AI Diagnostics & Reels:** Dynamic weekend surges, meal prep tips, subscription leakage flags, and card-swipeable reels powered by OpenAI API (with built-in local engine fallback).
*   **Premium Glassmorphic Design:** Sleek dark-navy fintech design system.

---

## 🛠️ Tech Stack

### Frontend
*   **React** (Vite scaffolding)
*   **Tailwind CSS** (Theme customizations)
*   **React Router DOM** (Route guards & navigation)
*   **Recharts** (Visual graphs)
*   **Lucide React** (Fintech iconography)

### Backend
*   **Node.js & Express.js**
*   **pg (PostgreSQL Client)**
*   **jsonwebtoken (JWT)**
*   **bcryptjs**
*   **OpenAI SDK**

### Database
*   **PostgreSQL**

---

## 📂 Project Structure

```text
kred/
├── backend/
│   ├── config/
│   │   └── db.js            # PostgreSQL connection pool manager
│   ├── middleware/
│   │   └── auth.js          # JWT protection middleware
│   ├── routes/
│   │   ├── auth.js          # Signup, Login, Google login, Profile update APIs
│   │   ├── expenses.js      # CRUD Transaction manager APIs
│   │   ├── calculator.js    # Compounding calculations & Life path vector simulator
│   │   ├── ai.js            # AI Insights & KRED Reels generator (OpenAI + Fallback)
│   │   └── dashboard.js     # KPI aggregations & Recharts datasets
│   ├── .env.example
│   ├── package.json
│   ├── schema.sql           # Database schema definition script
│   └── server.js            # Entry server listener
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── GlassCard.jsx # Glassmorphism design wrapper
    │   │   ├── Navbar.jsx    # Responsive navigation bar
    │   │   └── ReelCard.jsx  # Swipeable financial Reels
    │   ├── context/
    │   │   └── AuthContext.jsx # Global user auth & profile session states
    │   ├── pages/
    │   │   ├── Landing.jsx   # Product index page with interactive compound teaser
    │   │   ├── Login.jsx     # Login form
    │   │   ├── Signup.jsx    # User registration form
    │   │   ├── Dashboard.jsx # Main charts & intelligence center
    │   │   ├── Expenses.jsx  # Transaction tracker CRUD
    │   │   ├── FutureCost.jsx # Compounding calculator
    │   │   ├── LifeSimulator.jsx # Current vs Optimized path simulator
    │   │   └── Profile.jsx   # Profile details & Monthly income config
    │   ├── App.jsx           # Routing mapping & auth check guards
    │   ├── index.css         # Styling directives & fonts
    │   └── main.jsx          # Mount controller
    ├── tailwind.config.js
    ├── index.html            # Web entry and SEO meta configurations
    └── package.json
```

---

## ⚙️ Local Development Setup

### 1. Database Setup (PostgreSQL)
Create a new PostgreSQL database (e.g. named `kred`) and initialize the tables using the `backend/schema.sql` script:

```bash
psql -U postgres -d kred -f backend/schema.sql
```

### 2. Backend Configuration
Navigate to the `backend/` directory and copy `.env.example` to `.env`:

```bash
cd backend
cp .env.example .env
```

Configure the environment variables in `.env`:
*   `DATABASE_URL`: Set your PostgreSQL connection string.
*   `JWT_SECRET`: Input a secure secret key.
*   `OPENAI_API_KEY`: Add your OpenAI Key to unlock LLM-based insights. If left blank, KRED automatically falls back to its local analysis rule engine.

Run installation and start backend server:
```bash
npm install
npm run dev
```
The backend server runs at `http://localhost:5000`.

### 3. Frontend Configuration
Navigate to the `frontend/` directory and start development server:

```bash
cd ../frontend
npm install
npm run dev
```
The React application runs at `http://localhost:5173`.

---

## ⚡ Production Deployment

### Backend (Render / Heroku)
1.  Create a PostgreSQL database using Render's database manager.
2.  Deploy the `/backend` subfolder as a Node Web Service.
3.  Configure Environment Variables in Render:
    *   `DATABASE_URL` (using the hosted postgres instance)
    *   `JWT_SECRET`
    *   `NODE_ENV=production`
    *   `OPENAI_API_KEY` (optional)

### Frontend (Vercel)
1.  Connect your repository to Vercel.
2.  Set the **Root Directory** as `frontend`.
3.  Configure the **Build Command** as `npm run build` and **Output Directory** as `dist`.
4.  Configure the Environment Variable in Vercel:
    *   `VITE_API_URL`: Points to your deployed Backend URL (e.g. `https://kred-backend.onrender.com`).
