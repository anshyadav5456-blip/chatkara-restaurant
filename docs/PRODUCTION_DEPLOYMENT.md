# VELTRX × CHATKARA RESTAURANT — Production Deployment & Supabase Guide

## 1. Architecture Overview
- **Frontend & Server APIs:** Next.js 16.5.3 (App Router, React 19, TypeScript, Tailwind CSS v4)
- **Local/Self-Hosted DB:** SQLite WAL (`better-sqlite3`, foreign keys ON, busy_timeout 5000ms, online backup via `scripts/backup-db.ts`)
- **Cloud Production DB:** Supabase PostgreSQL (`supabase/migrations/0002_veltrx_production_schema_rls.sql`) with Row Level Security (RLS), Auth, Realtime, and Storage
- **Payments:** Server-side Razorpay order creation, HMAC-SHA256 verification (`/api/public/payments/razorpay/verify`), and authoritative server-to-server webhook handler (`/api/webhooks/razorpay`)

> **Important:** Static GitHub Pages (`github.io`) **cannot** run server APIs, HMAC webhook verification, HttpOnly cookies, or store secret keys (`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`). Use GitHub Pages **only** for the static preview demo. Host the real production SaaS on a Node/serverless host (Vercel, Cloud Run, Railway, Render, or Docker VPS).

## 2. Environment Variables (`.env.local` / Production Secrets)
Copy `.env.example` and populate:
| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Public | Canonical production URL (used in QR links) |
| `NEXT_PUBLIC_DEMO_MODE` | Public | Set `false` in production to hide demo credentials & disable demo payment buttons |
| `SESSION_SECRET` | Server Only | 32–64 byte random hex string (`openssl rand -hex 32`) |
| `DATABASE_PATH` | Server Only | Path for SQLite WAL DB (e.g. `/data/chatkara.db`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon key (safe with RLS enabled) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Only** | Never expose in client code or `NEXT_PUBLIC_*` |
| `RAZORPAY_KEY_ID` | Server Only | Razorpay live/test key ID |
| `RAZORPAY_KEY_SECRET` | Server Only | Razorpay secret for order creation & signature check |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public | Checkout.js public key ID |
| `RAZORPAY_WEBHOOK_SECRET` | **Server Only** | Secret for HMAC-SHA256 verification on `/api/webhooks/razorpay` |

## 3. Supabase Cloud Database Setup
1. Create a new Supabase project (`ap-south-1` Mumbai recommended for Indian latency).
2. Run migration via Supabase CLI (`supabase db push`) or paste into SQL Editor:
   - `supabase/migrations/0002_veltrx_production_schema_rls.sql`
3. Verify RLS is enabled on all 21 tables (tables include `restaurants`, `profiles`, `memberships`, `roles`, `restaurant_tables`, `menu_categories`, `menu_items`, `item_variants`, `orders`, `order_items`, `payments`, `webhook_events`, `kitchen_events`, `subscription_plans`, `subscriptions`, `billing_invoices`, `audit_logs`, `restaurant_settings`, `error_logs`, `support_tickets`).
4. Configure Supabase Auth (Email + Password) and link `profiles`/`memberships`.
5. Register `/api/webhooks/razorpay` in Razorpay Dashboard → Webhooks for `payment.captured`, `order.paid`, and `payment.failed`.

## 4. Separate Production Interface Routes
| Interface | Route | Auth Required |
|---|---|---|
| Customer QR Menu (Table 03) | `/t/chk-bandra-t03` (unique per table QR token) | None (guest) |
| Customer Order Tracking | `/track/[orderNumber]?token=[trackingToken]` | Signed tracking token |
| Kitchen Display System (KDS) | `/kitchen/login` → `/dashboard/kds` | `KITCHEN` / `MANAGER` / `OWNER` |
| Manager Desk | `/manager/login` → `/dashboard/orders` | `MANAGER` / `OWNER` |
| Owner Dashboard | `/owner/login` → `/dashboard` | `OWNER` |
| Cashier / POS | `/dashboard/pos` | `CASHIER` / `MANAGER` / `OWNER` |
| VELTRX Super Admin Console | `/super-admin/login` → `/super-admin` | `SUPER_ADMIN` only |

## 5. Backup & Restore (SQLite Mode)
```bash
# Create integrity-checked online WAL backup
npx tsx scripts/backup-db.ts

# Verify & restore into a target path
npx tsx scripts/restore-db.ts data/backups/<file>.db
```
For Supabase Cloud mode, enable daily automated PITR/backups in Supabase Project Settings → Database → Backups.

## 6. Build & Launch Checklist
```bash
rm -rf .next/types && npx next typegen && npx tsc --noEmit && npm run build
NEXT_PUBLIC_DEMO_MODE=false npm run start
```
Verify before opening to real diners:
1. `NEXT_PUBLIC_DEMO_MODE=false`
2. Change all seeded passwords immediately or delete demo tenants
3. Configure `RAZORPAY_WEBHOOK_SECRET` and test one ₹1 real UPI payment end-to-end
4. Confirm `AWAITING_PAYMENT` stays hidden from KDS until Razorpay webhook fires
