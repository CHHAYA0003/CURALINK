# Curalink — AI Medical Research Platform

> Search the frontiers of medical science

**MERN stack** | **Llama 3.3 70B** | **PubMed + OpenAlex + ClinicalTrials.gov**

---

## 🚀 Quick Start (Local)

### Prerequisites
- Node.js 18+
- MongoDB Atlas account (free)
- Groq API key (free) — https://console.groq.com

### 1. Clone and install
```bash
npm run install:all
```

### 2. Backend environment
```bash
cp backend/.env.example backend/.env
```
Fill in `backend/.env`:
```
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/curalink
JWT_SECRET=some_long_random_secret_string
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
NODE_ENV=development
```

### 3. Frontend environment
```bash
cp frontend/.env.example frontend/.env
```
Fill in `frontend/.env`:
```
REACT_APP_API_URL=http://localhost:5000
```

### 4. Run
```bash
# Terminal 1 — Backend
npm run dev:backend

# Terminal 2 — Frontend
npm run dev:frontend
```

Open http://localhost:3000 — login/register, then search!

---

## 🌐 Deploy to Vercel (Frontend) + Railway (Backend)

### Backend → Railway
1. Go to https://railway.app → New Project → Deploy from GitHub
2. Select your repo, set root to `/backend`
3. Add environment variables (same as `.env` above)
4. Railway gives you a URL like `https://curalink-backend.up.railway.app`

### Frontend → Vercel
1. Go to https://vercel.com → New Project → Import your repo
2. Set **Root Directory** to `frontend`
3. Add environment variable:
   - `REACT_APP_API_URL` = `https://your-railway-url.railway.app`
4. Deploy!

---

## 🏗️ Architecture

```
User → Login/Register (JWT)
     → Home Page Search (Disease + Query + optional Location)
         → Backend: Query Expansion
         → Parallel API calls:
             PubMed (100 results) + OpenAlex (150 results) + ClinicalTrials (50 results)
         → Deduplication + Ranking (relevance + recency + citations)
         → Top 8 publications + Top 6 trials → Llama 3.3 70B (via Groq)
         → Structured AI response + source cards displayed
     → Follow-up questions (maintains conversation context)
     → Report Analysis tab (PDF upload → AI structured report)
```

## 🤖 LLM: Llama 3.3 70B

Uses **Groq API** (free tier) with `llama-3.3-70b-versatile` model.

Fallback: local Ollama with `llama3.3:70b` if no Groq key set.

---

## 📁 Project Structure

```
curalink/
├── backend/
│   ├── src/
│   │   ├── server.js          # Express app + MongoDB
│   │   ├── routes/
│   │   │   ├── auth.js        # POST /api/auth/login, /register
│   │   │   ├── research.js    # POST /api/research/search
│   │   │   └── report.js      # POST /api/report/analyze
│   │   ├── models/
│   │   │   └── User.js        # MongoDB user schema
│   │   ├── services/
│   │   │   └── researchService.js  # PubMed + OpenAlex + ClinicalTrials + Llama
│   │   └── middleware/
│   │       └── auth.js        # JWT verification
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.js             # Auth gate
│   │   ├── context/
│   │   │   └── AuthContext.js # JWT auth state
│   │   ├── pages/
│   │   │   ├── AuthPage.js    # Login / Register
│   │   │   └── HomePage.js    # Main page (search + results + report tab)
│   │   └── components/
│   │       └── ReportAnalysis.js  # PDF report upload + analysis
│   └── package.json
└── README.md
```

---

## 🔑 Getting a Groq API Key (Free)
1. Go to https://console.groq.com
2. Sign up (free)
3. Create API key
4. Add as `GROQ_API_KEY` in backend `.env`

Groq gives free access to `llama-3.3-70b-versatile` — extremely fast inference.
