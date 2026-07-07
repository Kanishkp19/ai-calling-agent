# VoiceLeads AI

VoiceLeads AI is a premium multi-tenant, studio-grade platform that automates lead discovery, qualification scoring, and outbound voice-agent qualification calls using AI.

It features a dual-mode model:
- **Mode 1 (Agency Mode):** Use the system to identify local businesses lacking websites, generate pitch angles, and auto-call them to propose web development services.
- **Mode 2 (SaaS Mode):** White-label the platform for individual clients (e.g., cafes, salons, gyms), allowing them to manage their own campaigns and outbound voice outreach.

---

## 🎨 Visual Identity & Interface
The user interface is designed with a premium, Notion-inspired dark theme:
- **Canvas & Surface Palette:** `#111110` deepest body background, `#1C1C1B` sidebar, and `#252524` container cards.
- **Electric Accent Color:** High-contrast electric blue (`#2383E2`) representing connectivity and signal action.
- **Modern Typography:** Clean, readable fonts (Inter) with JetBrains Mono for stats, logs, and data-dense views.

---

## 🏗️ System Architecture

```mermaid
graph TD
    User([User Browser]) -->|Next.js 15 App| FE[Frontend Dashboard]
    FE -->|API Requests / JWT| BE[FastAPI Backend Server]
    BE -->|Postgres / Auth| DB[(Supabase DB)]
    BE -->|Queue Tasks| Celery[Celery Beat & Worker]
    Celery -->|1. Lead Scraping| SGAI[ScrapeGraphAI API]
    Celery -->|2. Web Scraper| Playwright[Playwright Web Analyzer]
    Celery -->|3. Call Triggers| Twilio[Twilio Voice API]
    Twilio -->|Audio Synthesis| Kokoro[Kokoro Local TTS Pipeline]
```

### Key Components

1. **Frontend (`/app`)**: Built on Next.js 15, using Tailwind CSS v4 and vanilla CSS tokens for dark theme layout stability. Includes pages for:
   - **Dashboard:** At-a-glance conversion funnels, call volumes, and active campaign actions.
   - **Campaigns:** Campaign creation, cloning, starting/pausing, and industry sector targeting.
   - **Leads:** Lead qualification score views (`Hot`, `Warm`, `Cold`), status tracking, and details.
   - **Calls:** Real-time call logs, duration trackers, and speech-to-text transcript summaries.
   - **Settings & Admin:** Tenant creation, custom branding configs, and system limits.

2. **Backend Server (`/backend`)**: Built using FastAPI, PostgreSQL (via Supabase), and SQLAlchemy ORM.
   - Handles REST API requests, tenant routing, and triggers lead extraction.
   - Exposes WebSocket endpoints for live call events and status changes.

3. **Background Worker Engine (`/backend/tasks`)**: Celery tasks run for heavy background actions:
   - **Lead Scraper (`extract_leads_task`):** Interacts with ScrapeGraphAI API to search for local businesses matching specific query criteria (capped at 10 leads/run on free tier).
   - **Website Analyzer:** Crawls lead web presence using Playwright to analyze loading times, mobile friendliness, SSL security, and identify pitch opportunities.
   - **Outbound Voice Calling:** Hooks into Twilio for outbound trunking and streams synthetic speech from Kokoro TTS.

---

## ⚡ Quick Start

### 1. Prerequisites
- **Node.js** v20+
- **Python** v3.12+
- **Supabase** Database Account
- **Celery Broker** (e.g., Redis or Supabase RabbitMQ)
- API Keys: `SGAI_API_KEY` (ScrapeGraphAI), `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`

### 2. Setting Up Backend & Worker
```bash
cd backend

# Create & activate virtual environment
python3.12 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment keys
cp .env.example .env
# Edit .env with your Supabase, Twilio, & ScrapeGraphAI credentials

# Start the API server
uvicorn main:app --reload --port 8000

# Start Celery worker & beat scheduler in separate terminals
celery -A tasks.celery_app worker --loglevel=info -Q calls,analysis,extract
celery -A tasks.celery_app beat --loglevel=info
```

### 3. Setting Up Frontend
```bash
# Return to the root workspace directory
cd ..

# Install packages
npm install

# Configure environment keys
cp .env.example .env.local
# Set NEXT_PUBLIC_API_URL to http://localhost:8000

# Start Next.js Development Server
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the dashboard.

---

## 🔒 Security & Tenants
- **Supabase RLS:** All tables are secured with Row Level Security policies.
- **Tenant Isolation:** Every data record is labeled with a `tenant_id`. Users can only access records matching their tenant session token.
