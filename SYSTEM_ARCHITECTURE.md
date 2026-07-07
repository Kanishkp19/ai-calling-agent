# VoiceLeads AI — System Architecture & Workflow Guide

VoiceLeads AI is a multi-tenant, white-label outbound sales agent platform. It manages scraping local business leads, auditing their websites, scheduling automated outbound calls, and orchestrating real-time AI conversations with CRM sync and instant slack alerts.

---

## 1. High-Level Architecture & Tiered Operations

The system consists of a Next.js frontend, a FastAPI backend, an asynchronous Celery task queue powered by Redis, and a PostgreSQL database.

Below is the visual overview of how these layers communicate:

![System Architecture Overview](./system_architecture.svg)

---

## 2. Core Subsystems

### A. Next.js Frontend Dashboard
* **Purpose**: Serves as the admin console where agency tenants manage lead generation, personas, calling campaigns, and live call transcripts.
* **Authentication**: Handled via Supabase Auth on the client. Auth sessions are validated at the backend gateway level.
* **Live Monitoring**: Subscribes to the database or WebSocket updates to render live call logs, campaign success metrics, and call transcripts segment-by-segment using the milliseconds offset data.

### B. FastAPI Backend
* **Purpose**: The primary API gateway and WebSocket server hosting the CallAgent runtime.
* **Routing**:
  * [routers/webhooks.py](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/routers/webhooks.py): Accepts call events from telephony providers and upgrades HTTP requests to bi-directional WebSockets to bridge raw audio.
  * [routers/leads.py](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/routers/leads.py) & [routers/campaigns.py](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/routers/campaigns.py): Manage campaigns creation, lead records, and settings.
* **Connection Lifecycle**: Reuses database engine pools for API requests but distributes custom engines to Celery workers using loop-safe helpers in [database.py](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/database.py#L51).

### C. Celery Asynchronous Task Engine
* **Redis Broker**: Connects backend and Celery workers to handle heavier tasks out-of-band.
* **Scheduler (Celery Beat)**: Periodically runs the campaigns engine to determine which campaigns are currently active and dials pending numbers.
* **Workers**:
  * **Lead Scraper (`extract_leads_task`)**: Spawns Playwright Chromium instances to navigate Google Maps search results, scrape local companies' contact data, and save listings.
  * **Website Analyzer (`analyze_campaign_leads`)**: Performs website technical checks (HTTPS, mobile responsiveness, latency, copyright year check) on scraped businesses.
  * **Dialer (`place_call`)**: Dispatches the telephony REST request to ring the prospect.

---

## 3. Database Schema & Entities

The database schema is fully defined in [backend/__init__.py](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/__init__.py) as SQLAlchemy model mappings:

```mermaid
erDiagram
    tenants ||--o{ users : "has members"
    tenants ||--o{ campaigns : "runs"
    tenants ||--o{ personas : "defines"
    tenants ||--o{ leads : "owns"
    tenants ||--o{ calls : "logs"
    tenants ||--o{ meetings : "books"

    personas ||--o{ campaigns : "assigned to"
    campaigns ||--o{ leads : "contains"
    campaigns ||--o{ calls : "contains"
    
    leads ||--o{ calls : "receives"
    leads ||--o{ meetings : "schedules"
    
    calls ||--o{ call_turns : "produces"
```

### Table Mappings
1. **`tenants`**: Represents isolated workspaces. Implements the multi-tenant architecture, allowing separate agencies to use the platform white-labeled with their brand name, styling, and color configuration.
2. **`users`**: Contains user credentials and roles (`super_admin`, `admin`, `member`) tied to Supabase Authentication.
3. **`personas`**: Configures the voice agent persona (voice ID, company name, services offered, pricing parameters, custom opening lines, rebuttals).
4. **`campaigns`**: Configures calling boundaries (permitted dialing hours, daily call caps, campaign status, and metrics like dial counts, connect rates, and bookings).
5. **`leads`**: Holds scraped target business details, including name, category, rating, location details, technical website audit results, and CRM mapping IDs.
6. **`calls`**: Logs individual outgoing calls, containing telephony session IDs, durations, final call status, and Gemini-evaluated qualification scores.
7. **`call_turns`**: Stores the spoken transcript exchange between the bot and the prospect, complete with exact millisecond offsets to render visual timelines in the UI.
8. **`meetings`**: Logs events scheduled by the agent via Cal.com.

---

## 4. End-to-End Operational Workflows

### A. Lead Discovery & Technical Audit
```
[User Dashboard Input]
        │
        ▼ (triggers API)
[extract_leads_task (Celery)] ──> Playwright Chromium (Scrapes Google Maps)
        │
        ▼ (saves Lead records)
[analyze_campaign_leads (Celery)] ──> HTTP check (HTTPS, Mobile Viewport, Speed, Copyright)
        │
        ▼ (saves Audit results)
[Ready for Campaign Outbound Calls]
```

### B. Outbound Call Scheduler
* Celery Beat runs [run_campaign_scheduler](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/tasks/call_tasks.py#L24) every 60 seconds.
* It filters all campaigns with status `"active"`.
* Validates if the current local system time falls within the campaign's `call_hours_start` and `call_hours_end`.
* Checks if today's call count has crossed `max_calls_per_day`.
* Queries the database for the next lead with status `"pending"` (attempts < 3).
* Dispatches the `place_call` Celery job.

### C. Live Voice Bridge & Call Scoring
```
[Telephony Call Connected]
        │
        ▼ (telephony hits webhook)
[FastAPI /call-answer] ──> Returns TwiML/Passthru XML directing stream
        │
        ▼ (telephony opens Websocket)
[FastAPI /ws/call/{call_id}]
        │
        ├─ (Starts stateful CallAgent Session)
        ├─ (Captures streamSid and triggers agent.greet())
        │
        ├──[Conversation Loops]
        │    Telephony mulaw audio stream ──> Deepgram Stream (STT)
        │    Deepgram transcript ──> Gemini 2.5 Flash Stream (LLM)
        │    Gemini sentence output ──> synthesize() (TTS)
        │    Synthesized audio ──> Telephony outbound stream
        │
        ▼ (Call Hangs Up)
[FastAPI on_call_ended()]
        │
        ▼ (Triggers asynchronous scoring)
[Gemini score_call()] ──> JSON result (score: hot/warm/cold, objections)
        │
        ├── DB updated (Lead status = Qualified/Not Interested)
        ├── If hot ──> Slack Alert sent to Webhook
        └── If hot/warm ──> CRM Synced (HubSpot contact created)
```

---

## 5. Network & System Requirements
* **Secure Webhook Ingress**: The backend must run over HTTPS (configured via reverse proxies or tunnels like `ngrok`) so telephony providers can send live HTTP requests and open WebSocket streams.
* **Audio Format Encoding**: Telephony engines transmit voice as **8kHz mulaw mono audio**.
  * Input audio is piped directly from the WebSocket to Deepgram listener in the same format.
  * TTS outputs (e.g., ElevenLabs/Gemini Aoede) must either return 8kHz mulaw directly, or be converted/resampled locally using Python's `audioop` and `pydub` modules prior to writing to the WebSocket.
