# ARCHITECTURE & SETUP GUIDE — VoiceLeads AI

VoiceLeads AI is a multi-tenant, white-label outbound sales agent platform. It automatically extracts local business leads (e.g., scraping Google Maps), pre-analyzes their websites to identify technical issues (SEO, performance, HTTPS, mobile support), schedules outbound calls, and conducts real-time voice conversations using a custom AI pipeline (Deepgram Nova-2 + Gemini 2.0 Flash + Google/ElevenLabs TTS).

---

## 1. System Architecture

The following diagram illustrates the relationship between the Frontend, FastAPI Backend, Task Queues, and the external AI/telephony services.

```mermaid
graph TD
    subgraph Frontend [Next.js Web App]
        UI["React Dashboard (Tailwind CSS)"]
        SupaAuth["Supabase Authentication"]
    end

    subgraph Backend [FastAPI Application]
        API["FastAPI API Server"]
        Agent["CallAgent (Real-Time Audio Session)"]
    end

    subgraph Queue & Database
        DB[("PostgreSQL Database (Supabase)")]
        Redis[("Redis Broker & Cache")]
        Celery["Celery Workers (Extract/Analysis/Calls)"]
    end

    subgraph AI Pipeline
        STT_API["Deepgram Nova-2 (STT)"]
        Gemini["Google Gemini 2.0 Flash (LLM)"]
        TTS_API["Google Cloud / ElevenLabs (TTS)"]
    end

    subgraph External Connections
        Tel["Telephony (Exotel / Twilio / Plivo)"]
        Maps["Google Maps Scraper (Playwright)"]
        CRM["HubSpot CRM"]
        Slack["Slack Notifications"]
    end

    UI -->|API Requests| API
    UI -->|Authentication| SupaAuth
    API -->|ORM/Queries| DB
    Celery -->|Read/Write Records| DB
    API -->|Queue Tasks| Redis
    Redis -->|Consume Tasks| Celery
    Celery -->|Trigger Outbound Call| Tel
    Tel -->|Call Answer Webhook| API
    API -->|Open WS Bridge| Agent
    Tel -->|Real-Time Audio| Agent
    Agent -->|Speech Audio| STT_API
    STT_API -->|Text Transcript| Agent
    Agent -->|Prompt + Chat History| Gemini
    Gemini -->|Response Text| Agent
    Agent -->|Response Text| TTS_API
    TTS_API -->|PCM Audio Bytes| Agent
    Agent -->|Audio payload| Tel
    Agent -->|Post-call Scoring| Gemini
    Agent -->|Sync Hot/Warm Lead| CRM
    Agent -->|Notify Channel| Slack
    Celery -->|Lead Scraper| Maps
```

---

## 2. Core Workflows

### A. Lead Discovery & Pre-Call Analysis
1. **Extraction**: A user enters a query (e.g. `"cafes in Jaipur"`) on the Dashboard. This dispatches a background task (`extract_leads_task` in [analysis_tasks.py](file:///Users/kanishk_pandey/Desktop/ai-callig /backend/analysis_tasks.py)) to run the scraper in [lead_extractor.py](file:///Users/kanishk_pandey/Desktop/ai-callig /backend/lead_extractor.py).
2. **Playwright Scraper**: The scraper opens a headless browser on Google Maps, scrolls to extract listings, parses details (name, phone, website, rating), and saves them to PostgreSQL as pending `Lead` records.
3. **Analysis**: Once saved, a batch task (`analyze_campaign_leads`) fetches the homepage of each lead's website and evaluates:
   - HTTPS / SSL certificates.
   - Load times (latency check).
   - Mobile friendliness (`viewport` tag presence).
   - Outdated copyright year in the footer.
   - Google PageSpeed score (if Places API key is set).
4. **Context Injection**: These website issues are saved in the `website_analysis` field of the `Lead` model to form a custom "hook" when calling the prospect.

### B. Call Scheduling (Celery & Celery Beat)
1. **Scheduler**: Celery Beat runs `run_campaign_scheduler` in [call_tasks.py](file:///Users/kanishk_pandey/Desktop/ai-callig /backend/call_tasks.py) every 60 seconds.
2. **Criteria Check**: It checks active campaigns:
   - Is it currently within call hours (e.g., 09:00 - 18:00)?
   - Has the campaign reached its daily limit?
   - Are there pending leads (attempts < 3)?
3. **Dispatch**: If yes, Celery enqueues `place_call` for the next lead. It updates the lead status to `calling` and triggers the telephony provider's API.

### C. Live Voice Bridge (WebSocket Call Event)
When a prospect answers their phone, the telephony provider hits our webhook, starting a real-time speech conversation.

```mermaid
sequenceDiagram
    participant Prospect as Prospect (Phone)
    participant Tel as Telephony Provider (Twilio/Exotel)
    participant API as FastAPI Webhook
    participant Agent as CallAgent (WebSocket)
    participant STT as Deepgram Nova-2
    participant LLM as Gemini 2.0 Flash
    participant TTS as Google Cloud TTS / ElevenLabs

    Prospect->>Tel: Answers Call
    Tel->>API: HTTP POST /webhooks/call-answer?call_id=xyz
    API-->>Tel: Returns XML (Direction to open WebSocket Stream)
    Tel->>API: Connects WebSocket to /ws/call/xyz
    API->>Agent: Spawn CallAgent Session
    Agent->>TTS: Generate Opening Greeting (configured in Persona)
    TTS-->>Agent: Raw Audio Bytes
    Agent->>Tel: Send Audio Payload
    Tel->>Prospect: Speaks Greeting

    Note over Prospect, Agent: Conversation Loop
    Prospect->>Tel: Speaks
    Tel->>Agent: Stream Audio Chunk (base64 mu-law)
    Agent->>STT: Forward Audio Stream
    Note over STT: 300ms silence detected (End of speech)
    STT-->>Agent: Final Text Transcript
    Agent->>LLM: get_response(prompt, history, transcript)
    LLM-->>Agent: Response Text (Max 150 tokens)
    Agent->>TTS: synthesize(response_text)
    TTS-->>Agent: Audio Bytes (8kHz Mono PCM)
    Agent->>Tel: Send Audio Payload
    Tel->>Prospect: Speaks Reply
```

### D. Post-Call Processing & CRM Synchronization
When the prospect hangs up:
1. **WebSocket Closes**: The stream terminates.
2. **Transcription Evaluation**: `CallAgent` joins all conversational turns and sends the full transcript to Gemini via `score_call` in [llm.py](file:///Users/kanishk_pandey/Desktop/ai-callig /backend/llm.py).
3. **Structured Scoring**: Gemini returns a JSON object classifying the lead (`hot`, `warm`, `cold`), indicating interest, and summarizing key objections.
4. **CRM & Notifications**:
   - Updates the lead's status in PostgreSQL (leads marked `hot` or `warm` are qualified).
   - If the lead is `hot`, dispatches an alert to a Slack channel using a Slack webhook.
   - Synchronizes qualified leads into HubSpot CRM (creating or updating contact cards via [crm.py](file:///Users/kanishk_pandey/Desktop/ai-callig /backend/services/crm.py)).

---

## 3. Database Schema

All database models are located in [backend/__init__.py](file:///Users/kanishk_pandey/Desktop/ai-callig /backend/__init__.py) and structured as SQLAlchemy Async ORM classes:

*   **`tenants`**: The white-label core. Restricts databases by workspace slug. Stores brand styling (color, custom name) and subscription levels.
*   **`users`**: Profiles referencing Supabase authentication accounts. Supports roles (`super_admin`, `admin`, `member`).
*   **`personas`**: Configurable settings for the AI agent (voice actor IDs, pitches, pricing parameters, pre-written rebuttals for common objections).
*   **`campaigns`**: Aggregated groups for outbound dials. Defines hours of operation, daily call quotas, and keeps track of success indicators (dials, connections, bookings).
*   **`leads`**: Profiles for targeted contacts. Stores addresses, website analysis JSONs, rating scores, status logs, and CRM references.
*   **`calls`**: Specific logging for call engagements. Captures provider SID tokens, call durations, and call scores (`hot` | `warm` | `cold`).
*   **`call_turns`**: Transcripts of spoken exchanges, categorized by roles (`agent` | `prospect`) with offsets in milliseconds to power the dashboard's live call view.
*   **`meetings`**: Scheduled calendar events booked via Cal.com.

---

## 4. Environment Variables (`.env`)

To run the application, configure two `.env` files: one in the `backend/` directory, and one at the root of the project (for the Next.js frontend).

### A. Backend Settings (`backend/.env`)
Copy [backend/.env.example](file:///Users/kanishk_pandey/Desktop/ai-callig /backend/.env.example) to `backend/.env`:

| Key | Example Value | Description |
|---|---|---|
| `ENVIRONMENT` | `development` | `development` (enables Swagger UI) or `production`. |
| `SECRET_KEY` | `some-long-random-string` | Used by FastAPI for signing authentication web tokens. |
| `BACKEND_CORS_ORIGINS` | `http://localhost:3000` | Allowed origins. |
| `WEBHOOK_BASE_URL` | `https://xxxx.ngrok-free.app` | External URL (e.g. ngrok) for telephony callbacks. |
| `DATABASE_URL` | `postgresql+asyncpg://...` | Connection URI. Needs async engine prefix (`+asyncpg`). |
| `REDIS_URL` | `redis://localhost:6379/0` | Used by Celery for message brokers and task results. |
| `SUPABASE_URL` | `https://xxxx.supabase.co` | Supabase endpoint. |
| `SUPABASE_SERVICE_ROLE_KEY`| `eyJhbGc...` | Supabase service role key (bypasses RLS to query tables). |
| `TELEPHONY_PROVIDER` | `exotel` | Primary voice route: `exotel`, `plivo`, or `twilio`. |
| `DEEPGRAM_API_KEY` | `your-deepgram-key` | Required. Powers Speech-to-Text Nova-2 streaming. |
| `TTS_PROVIDER` | `google` | Primary TTS generator: `google`, `elevenlabs`, or `kokoro`. |
| `GOOGLE_APPLICATION_CREDENTIALS` | `./google-credentials.json` | Path to Google Service Account JSON (required if TTS is Google). |
| `GOOGLE_API_KEY` | `your-gemini-key` | Required. Used for Gemini 2.0 Flash responses and scoring. |

### B. Frontend Settings (`.env.local` at the root)
Create a `.env.local` file at the root directory of the workspace:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## 5. How to Start the Application

Follow these steps to run the application in your local environment.

### Prerequisites
Make sure you have installed:
*   Python 3.12
*   Node.js 20+
*   Docker (for Redis)
*   ngrok (to receive phone call webhooks locally)

---

### Step 1: Start Redis Database
Celery relies on Redis as a broker. Launch it using Docker:
```bash
docker run -d -p 6379:6379 redis:7-alpine
```

---

### Step 2: Configure Database Schema
Apply the migrations using Supabase or direct SQL execution:
1. Open your Supabase Project's SQL Editor.
2. Paste the SQL contents of [backend/001_initial_schema.sql](file:///Users/kanishk_pandey/Desktop/ai-callig /backend/001_initial_schema.sql).
3. Execute the script to instantiate all tables.

---

### Step 3: Configure External Webhook Tunnel
Outbound calls require telephony providers to reach your local server. Tunnel port `8000`:
```bash
ngrok http 8000
```
Copy the secure forwarding address (`https://xxxx.ngrok-free.app`) and paste it as `WEBHOOK_BASE_URL` in your `backend/.env`.

---

### Step 4: Run the Backend API
1. Navigate to the backend directory and set up a virtual environment:
   ```bash
   cd backend
   python3.12 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt
   ```
2. Install browser dependencies (used by Playwright for lead scraping):
   ```bash
   playwright install chromium
   ```
3. Boot up the Uvicorn web server:
   ```bash
   uvicorn main:app --reload --port 8000
   ```

---

### Step 5: Start Celery Workers
Keep your Python virtual environment active and start the processing queues in separate terminal windows:

*   **Terminal 2 (Celery Workers)**:
    ```bash
    cd backend
    source venv/bin/activate
    celery -A celery_app worker --loglevel=info -Q calls,analysis,extract
    ```
*   **Terminal 3 (Celery Beat Scheduler)**:
    ```bash
    cd backend
    source venv/bin/activate
    celery -A celery_app beat --loglevel=info
    ```

---

### Step 6: Start the Frontend App
Open a separate terminal at the root of the project:
1. Install node dependencies:
   ```bash
   npm install
   ```
2. Launch the Next.js development server:
   ```bash
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

### Step 7: Create Your User Account
1. Open the frontend UI and click **Sign Up** to create an account.
2. In your Supabase SQL Editor, run the following script to bind your authenticated Supabase user profile to a workspace Tenant (replace the UUID placeholders with your actual user UID from Supabase):
   ```sql
   -- Create a Tenant
   INSERT INTO public.tenants (id, name, slug, plan, brand_name, brand_color)
   VALUES (
     'da12ff9d-1951-4045-8025-414ad776f3f1', -- Generated random UUID
     'My Agency Workspace',
     'my-agency',
     'pro',
     'My Agency',
     '#4F6EF7'
   );

   -- Link your Supabase User UID to the Tenant as super_admin
   INSERT INTO public.users (id, tenant_id, email, full_name, role)
   VALUES (
     'YOUR-SUPABASE-AUTH-USER-UUID', -- Look up this UID in Supabase Auth > Users tab
     'da12ff9d-1951-4045-8025-414ad776f3f1',
     'your-email@example.com',
     'Your Administrator Name',
     'super_admin'
   );
   ```
3. Reload the dashboard interface. You will be fully signed in. You can configure your agent persona under settings and launch your first calling campaign!
