# Setup, Supabase Migration & Deployment Guide

## Environment Variables (`.env.local`)

| Variable | Purpose |
| :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Canonical origin used for QR code URLs (e.g. `https://app.chatkara.in`). |
| `NEXT_PUBLIC_DEMO_MODE` | Set `true` in dev to show demo quick-fill accounts; **MUST be `false` in production**. |
| `DATABASE_PATH` | Path to local SQLite WAL database file (default `./data/chatkara.db`). |
| `SESSION_SECRET` | Strong 64-char random hex secret for HMAC session token hashing. |
| `COOKIE_SECURE` | Set `true` when serving over HTTPS in production. |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional: Activates Supabase cloud configuration mode. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional: Public anon key for Supabase client/Realtime. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional: Server-only service role key (never expose to client). |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Optional: Activates live Razorpay order creation & HMAC verification. |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | Optional: Future LLM enrichment on top of deterministic SQL insights. |

## Moving to Supabase PostgreSQL (Production Cloud)

1. Create a Supabase project.
2. Open the Supabase SQL Editor (or run `supabase db push`) and execute:
   `supabase/migrations/0001_chatkara_supabase_rls.sql`
3. Verify Row Level Security (RLS) is enabled across all tenant tables and `supabase_realtime` publication includes `orders`, `order_items`, and `restaurant_tables`.
4. Provision Supabase Storage bucket `menu-images` for public read / authenticated manager write.
5. Configure Supabase Auth providers and map JWT `auth.uid()` to `public.profiles`.

## Self-Hosted Docker / VM Production Deployment

- Run behind a reverse proxy (Caddy / Nginx) terminating TLS (`HTTPS`).
- Mount `/app/data` and `/app/public/uploads` as persistent volumes.
- Schedule daily SQLite online backups (`sqlite3 chatkara.db ".backup backup.db"`) if running local SQLite mode.
- Set `COOKIE_SECURE=true` and `NEXT_PUBLIC_DEMO_MODE=false`.
