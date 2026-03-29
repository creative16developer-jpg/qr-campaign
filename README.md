# QR Campaign Tracking System

A complete backend system for pre-launch advertising campaigns using QR codes.

---

## What's included

- QR code generation (PNG download)
- Scan tracking (city via IP, device type, timestamp)
- Form submission collection (Name, Phone, City)
- Admin dashboard (live stats, charts, tables)
- CSV + Excel export
- Landing page for end users

---

## Quick Setup (Local)

### 1. Install Node.js
Download from https://nodejs.org (choose LTS version)

### 2. Install dependencies
```bash
cd qr-campaign
npm install
```

### 3. Set up MongoDB Atlas (free)
1. Go to https://mongodb.com/cloud/atlas
2. Create a free account → Create a free cluster
3. Click "Connect" → "Connect your application"
4. Copy the connection string (looks like: `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/`)

### 4. Create your .env file
```bash
cp .env.example .env
```
Open `.env` and fill in:
```
PORT=3000
MONGODB_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/qr-campaign
BASE_URL=http://localhost:3000
ADMIN_API_KEY=make-up-a-strong-secret-key
```

### 5. Run the server
```bash
npm run dev
```

### 6. Open in browser
- Landing page: http://localhost:3000
- Admin dashboard: http://localhost:3000/admin

---

## Deploy to Railway (Recommended — free tier)

### Step 1: Push to GitHub
1. Create a GitHub account at github.com
2. Create a new repository (name: `qr-campaign`)
3. Upload all project files to the repo

### Step 2: Deploy on Railway
1. Go to https://railway.app
2. Sign up with GitHub
3. Click "New Project" → "Deploy from GitHub repo"
4. Select your `qr-campaign` repo
5. Click "Deploy"

### Step 3: Add environment variables
In Railway dashboard → your project → "Variables" tab:
```
MONGODB_URI    = your Atlas connection string
BASE_URL       = https://your-app-name.railway.app
ADMIN_API_KEY  = your-secret-key
PORT           = 3000
```

### Step 4: Get your live URL
Railway gives you a URL like: `https://qr-campaign-production.railway.app`

Update `BASE_URL` in Railway Variables to this URL, then redeploy.

---

## Deploy to Render (Alternative — also free)

1. Go to https://render.com → New Web Service
2. Connect GitHub → select your repo
3. Build command: `npm install`
4. Start command: `node server.js`
5. Add environment variables (same as Railway above)

---

## How to use

### Generate a QR code
1. Open `/admin` in your browser
2. Enter your API key (the one you set in .env)
3. Click "New QR Code"
4. Fill: Label (e.g. "Ring Road Poster"), Location, Target URL
5. Download the PNG → print on your pamphlet/poster

### View scan data
- Admin dashboard shows real-time scans, form submissions, city breakdown
- Sidebar: Export CSV or Excel anytime

### API endpoints (for advanced use)
```
POST /api/qr/generate       — create a QR code
GET  /api/qr                — list all QR codes
GET  /api/qr/:id/stats      — stats for one QR
POST /api/form              — submit a form (used by landing page)
GET  /api/form              — list all submissions
GET  /api/export/stats      — dashboard stats
GET  /api/export/scans.csv  — download scans
GET  /api/export/submissions.csv — download leads
GET  /api/export/all.xlsx   — full Excel report
GET  /r/:qrId               — redirect + log scan
```
All admin routes require header: `x-api-key: YOUR_KEY`

---

## Project structure
```
qr-campaign/
├── server.js              — Express app entry point
├── .env                   — Your config (never commit this)
├── models/
│   ├── QRCode.js          — QR code schema
│   ├── ScanEvent.js       — Scan tracking schema
│   └── FormSubmission.js  — Form leads schema
├── routes/
│   ├── qr.js              — QR generation + management
│   ├── track.js           — Redirect + scan logging
│   ├── form.js            — Form submission
│   └── export.js          — CSV, Excel, stats
├── middleware/
│   └── auth.js            — API key authentication
└── public/
    ├── landing.html        — User-facing landing page
    ├── admin.html          — Admin dashboard
    └── qrcodes/            — Generated QR PNG files
```
