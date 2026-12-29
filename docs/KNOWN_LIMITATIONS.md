# Known Limitations & Remaining External Setup Tasks

This document transparently lists what works today out-of-the-box vs what requires external cloud accounts, credentials, or further iteration before serving real paying restaurant customers.

## 1. External Cloud Credentials Required
- **Supabase Cloud (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`):** Currently unset in `.env.local`. Complete PostgreSQL migrations + RLS (`supabase/migrations/0002_veltrx_production_schema_rls.sql`) are ready to apply, while runtime currently uses the built-in SQLite WAL engine.
- **Razorpay Live Keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`):** Currently unset. Demo payment flow works locally in clearly labeled demo mode; live signature verification and webhook processing automatically enforce strict verification once keys are configured.
- **AI LLM Key (`GEMINI_API_KEY` or `OPENAI_API_KEY`):** Unset; AI Insights safely falls back to deterministic SQL analytics.

## 2. Hosting & Deployment Boundary
- **GitHub Pages (`https://anshyadav5456-blip.github.io/chatkara-restaurant/`)** only supports static HTML/CSS/JS files (`localStorage` demo). Real multi-tenant backend, Supabase Auth, KDS real-time sync, Super Admin, and Razorpay webhooks require hosting the `main` Next.js application on a Node/serverless host (Vercel, Google Cloud Run, Railway, Render, or VPS).

## 3. Operational Limitations in Current Build
- **In-memory rate limiting & SSE bus:** Works reliably on a single Node server instance. For horizontal multi-instance scaling, back rate limits and realtime pub/sub with Redis/Upstash or Supabase Realtime.
- **Silent thermal printing:** Browser receipt & 80mm KOT printing works; automatic unattended kitchen silent printing requires a local print bridge agent (e.g. QZ Tray / ESC-POS LAN agent).
- **Offline/poor-network order queueing:** Server-side idempotency prevents duplicate orders during retries; full offline IndexedDB service-worker queueing is a recommended future enhancement.
- **Live SaaS subscription auto-billing:** `billing_invoices` and expiry controls are implemented inside `/super-admin`; automated recurring Razorpay Subscription mandates require live Razorpay plan IDs.
- **Data Access Layer:** API routes currently execute against SQLite WAL directly; switching the runtime adapter from SQLite to `@supabase/supabase-js` Postgres queries requires provisioning a Supabase project and updating the service layer queries once credentials are attached.
