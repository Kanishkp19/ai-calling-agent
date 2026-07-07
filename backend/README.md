# VoiceLeads AI — Calling Agent Platform

Dual-mode AI calling agent:
- **Mode 1 (Agency):** Use it yourself to generate leads for your web dev business
- **Mode 2 (SaaS):** Sell it to other businesses — each client gets their own branded workspace

---

## Project Structure

```
voiceleads/
├── frontend/          # Next.js 15 dashboard
├── backend/           # FastAPI + Celery
└── supabase/          # Migrations + RLS
```

## Quick Start

```bash
# 1. Backend
cd backend
python3.12 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in your keys
uvicorn main:app --reload --port 8000

# 2. Celery worker (new terminal)
celery -A tasks.celery_app worker --loglevel=info

# 3. Frontend
cd frontend
npm install
cp .env.example .env.local  # fill in your keys
npm run dev

# 4. Database
supabase db push

# 5. Tunnel for Twilio/Exotel webhooks (dev)
ngrok http 8000
```

## Multi-Tenant Model

Every user belongs to a **tenant**. When you use it yourself, you are `tenant_id = your_id`.
When you sell it to a gym, that gym owner is a new tenant with their own isolated data,
their own agent persona, their own leads — nothing shared.

To white-label for a client:
1. Create a new tenant via admin panel (`/admin/tenants/new`)
2. Set their `brand_name`, `brand_color`, `logo_url`
3. Share their login link — they see YOUR product with THEIR brand
4. You see all tenants + their stats from your super-admin view
