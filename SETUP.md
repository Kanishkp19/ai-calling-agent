# SETUP GUIDE — VoiceLeads AI
## From zero to first live call

---

## Prerequisites

- Python 3.12
- Node.js 20+
- Docker (for Redis locally)
- ngrok (for webhook tunneling in dev)
- A Supabase account (free)
- A Deepgram account (free $200 credit)
- A Google Cloud account (free TTS 1M chars/mo)

---

## Step 1 — Supabase Setup

1. Go to supabase.com → New Project
2. Copy your project URL and anon key
3. Go to SQL Editor → paste the entire contents of `supabase/migrations/001_initial_schema.sql` → Run
4. Go to Authentication → Providers → Enable Google OAuth
5. Add your domain to the allowed redirect URLs

---

## Step 2 — Google Cloud Setup (Free TTS)

1. Go to console.cloud.google.com
2. Create a new project → Enable "Cloud Text-to-Speech API"
3. Create a Service Account → Download JSON key
4. Save the JSON file as `backend/google-credentials.json`
5. Set `GOOGLE_APPLICATION_CREDENTIALS=./google-credentials.json` in backend `.env`

---

## Step 3 — Deepgram Setup (Free $200 credit)

1. Go to deepgram.com → Sign up
2. Create an API key
3. Set `DEEPGRAM_API_KEY=your_key` in backend `.env`

---

## Step 4 — Telephony Setup

### Option A: Exotel (India, recommended)
1. Go to exotel.com → Sign up for trial
2. Get SID, API Key, API Token from Dashboard
3. Buy or use a trial Exotel number
4. Set all EXOTEL_* vars in `.env`
5. Set `TELEPHONY_PROVIDER=exotel`

### Option B: Twilio (global, has trial credit)
1. Go to twilio.com → Sign up
2. Get Account SID, Auth Token, buy a phone number
3. Set all TWILIO_* vars in `.env`
4. Set `TELEPHONY_PROVIDER=twilio`

---

## Step 5 — Backend Setup

```bash
cd backend
python3.12 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium        # For Google Maps scraping

cp .env.example .env
# Fill in all values in .env

# Start Redis
docker run -d -p 6379:6379 redis:7-alpine

# Run the API server
uvicorn main:app --reload --port 8000

# In a second terminal: run Celery worker
source venv/bin/activate
celery -A tasks.celery_app worker --loglevel=info -Q calls,analysis,extract

# In a third terminal: run Celery beat (scheduler)
source venv/bin/activate
celery -A tasks.celery_app beat --loglevel=info

# In a fourth terminal: expose webhook URL
ngrok http 8000
# Copy the https URL → set as WEBHOOK_BASE_URL in .env → restart uvicorn
```

---

## Step 6 — Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
# Set NEXT_PUBLIC_API_URL=http://localhost:8000

npm run dev
# Open http://localhost:3000
```

---

## Step 7 — First Login & Tenant Setup

1. Open `http://localhost:3000` → click Sign Up → create your account
2. After login, your user exists in Supabase Auth but NOT yet in `public.users`
3. Run this SQL in Supabase SQL Editor (replace UUIDs with real values):

```sql
-- 1. Create YOUR tenant
INSERT INTO public.tenants (id, name, slug, plan, brand_name, brand_color)
VALUES (
  gen_random_uuid(),
  'WebCraft Studios',
  'webcraft',
  'pro',
  'WebCraft Studios',
  '#4F6EF7'
) RETURNING id;

-- 2. Copy the tenant ID from above, then insert yourself as super_admin
INSERT INTO public.users (id, tenant_id, email, full_name, role)
VALUES (
  'YOUR-SUPABASE-AUTH-USER-UUID',   -- from Supabase Auth > Users tab
  'TENANT-UUID-FROM-ABOVE',
  'your@email.com',
  'Your Name',
  'super_admin'
);
```

4. Refresh the dashboard — you're in.

---

## Step 8 — Configure Your Agent

1. Go to `/settings` in the dashboard
2. Fill in: Agent Name, Company Name, Opening Line, Services, Pitch Points
3. Save

---

## Step 9 — First Campaign

1. Go to `/campaigns` → New Campaign
2. Fill in name, industry (e.g. "cafe"), city (e.g. "Jaipur")
3. Step 2: Choose "Auto-Extract" → type "cafes in Jaipur" → set limit to 20 for first test
4. Step 3: Set call hours 10:00–17:00, max 10 calls/day
5. Toggle "Start calling immediately" → Launch

Watch the dashboard — leads will appear, and within 60 seconds the first call fires.

---

## Step 10 — Selling to a Client (White-Label)

When you want to sell VoiceLeads to another business:

1. Go to `/admin` (super admin only)
2. Click "New Client Workspace"
3. Enter their business name, email, brand color
4. Click Create
5. Send them your platform URL — they sign up with their email
6. First login auto-assigns them to their workspace (you'll need to run the same SQL as Step 7 but with their auth UUID and the new tenant ID)
7. They see a dashboard with their brand — completely isolated from your data

To customize their experience further: set their `brand_color` and `brand_name` in the admin panel.

---

## Deployment (Production)

### Backend → Railway
```bash
railway login && railway new
railway add --service api
railway variables set DATABASE_URL=... REDIS_URL=... # all env vars
railway up
```

### Celery → Railway (second service)
```
Start command: celery -A tasks.celery_app worker -B --loglevel=info
```

### Frontend → Vercel
```bash
vercel --prod
# Set env vars in Vercel dashboard
```

### After deploying:
1. Update `WEBHOOK_BASE_URL` to your Railway URL
2. Update Supabase Auth → Redirect URLs to your Vercel domain
3. Update Google OAuth → Authorized redirect URIs to your Vercel domain

---

## Cost Summary (Monthly)

| Service | Free Tier | Paid After |
|---|---|---|
| Supabase | Free forever | $25/mo for more DB |
| Vercel | Free forever | $20/mo Pro |
| Railway | $5 credit | ~$10–15/mo after |
| Deepgram | $200 free credit | $0.0043/min after |
| Google TTS | 1M chars/month | $4/1M chars after |
| Exotel | Trial credits | ~₹0.25–0.50/min |
| Gemini | 1M tokens/day free | $0.075/1M tokens after |
| Cal.com | Free forever | — |
| HubSpot | Free forever | — |

**Zero-spend runway: 500–1000 calls before paying anything.**
**First paid month (1000 calls/mo): ~₹500–1500 in Exotel charges only.**
