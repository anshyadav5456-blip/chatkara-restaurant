# CHATKARA RESTAURANT — Ultimate Restaurant Management SaaS Platform

A commercial-quality, full-stack, multi-tenant **Restaurant Operating System** connecting customers, owners, managers, kitchen staff, cashiers, delivery riders, and SaaS platform administrators in real time.

## Architecture Summary

- **Frontend:** Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, Sonner Toasts, `qrcode`.
- **Database (Zero-Dependency Local Runtime):** SQLite WAL (`better-sqlite3`) with 36 relational tables, foreign keys enforced (`PRAGMA foreign_keys = ON`), CHECK constraints, unique constraints, indexes, and atomic `db.transaction(...)` safety.
- **Production Cloud Schema (Ready to Activate):** Complete Supabase PostgreSQL + Auth + Row Level Security (RLS) + Realtime publication migration in [`supabase/migrations/0001_chatkara_supabase_rls.sql`](supabase/migrations/0001_chatkara_supabase_rls.sql).
- **Authentication & Authorization:** `scrypt` salted password hashing with `crypto.timingSafeEqual`, HMAC-SHA256 hashed DB-backed `sessions` via `HttpOnly` cookies, 6-role RBAC matrix (`SUPER_ADMIN`, `OWNER`, `MANAGER`, `CASHIER`, `KITCHEN`, `DELIVERY`), strict tenant isolation (`restaurant_id`), and branch-level scoping (`branch_id`).
- **Real-Time Sync:** Tenant- and tracking-token-scoped **Server-Sent Events (SSE)** at `/api/sse` keeping KDS, Cashier POS, Owner Dashboard, Table Floor Plan, Delivery Portal, and Customer Order Tracking synchronized instantaneously.
- **Payments:** Server-side Razorpay order creation & HMAC-SHA256 signature verification (`/api/public/payments/razorpay/*`), Pay-at-Counter workflow, refund workflow, separate configurable **UPI Payment QR** system (`upi_id`, uploaded QR image, checkout note — independent of Table Order QRs), plus clearly labeled **Demo Mode** payment simulator (`/api/public/payments/demo`) when live Razorpay credentials are unset.
- **Timezone & Historical Reporting:** Strict `Asia/Kolkata` (IST, `+05:30`) date boundaries and daily/hourly analytics buckets. Orders persist 24/7 even while Admin is logged out and appear immediately upon login.
- **Auth Extras:** Gmail-compatible login, rate-limited authentication & ordering endpoints, and password reset API (`/api/auth/reset-password`).

## Demo SaaS Subscription Packages

| Plan | Monthly Price | Notes |
| :--- | :--- | :--- |
| **BASIC** | **₹2,999** | Core QR menu, table QRs & live orders (Demo pricing) |
| **STANDARD** | **₹6,999** | Full POS, KDS + waiter handoff, inventory & IST analytics (Demo pricing) |
| **PREMIUM** | **₹9,999** | Multi-branch, AI insights, loyalty, reservations & priority tools (Demo pricing) |

> **Billing Notice:** Domain registration, hosting, payment gateway fees, and external cloud/API costs remain separate unless explicitly configured otherwise. No paid subscriptions are activated automatically in demo mode.

## Quick Start

```bash
cd chatkara-restaurant
cp .env.example .env.local   # Configure SESSION_SECRET & optional keys
npm install
npm run db:seed              # Initializes schema & realistic demo dataset
npm run dev                  # http://localhost:3000
```

Production build:
```bash
npm run build
npm run start
```

Reset demo database:
```bash
npm run db:reset
```

## Automated Verification Suites

```bash
npx tsx scripts/verify-demo-scenarios.ts   # All 12 enhancement demo scenarios, reset-password, IST & plan pricing
npx tsx scripts/verify-workflows.ts        # Full 31-module E2E regression suite (tamper protection, RBAC, isolation)
```

## Development-Only Demo Accounts

> **Security Note:** Quick-fill buttons on `/login` are gated by `NEXT_PUBLIC_DEMO_MODE=true`. Set `NEXT_PUBLIC_DEMO_MODE=false` in production and rotate/remove seeded demo accounts.

| Role | Email | Password | Home Route |
| :--- | :--- | :--- | :--- |
| Owner (All Branches) | `owner@chatkara.in` | `Owner@1234` | `/dashboard` |
| Manager (Bandra Flagship) | `manager@chatkara.in` | `Manager@1234` | `/dashboard` |
| Manager (Indiranagar) | `blr.manager@chatkara.in` | `Manager@1234` | `/dashboard` |
| Cashier / POS | `cashier@chatkara.in` | `Cashier@1234` | `/dashboard/pos` |
| Kitchen Display (KDS) | `kitchen@chatkara.in` | `Kitchen@1234` | `/dashboard/kds` |
| Delivery Partner | `delivery@chatkara.in` | `Delivery@1234` | `/delivery` |
| SaaS Super Admin | `admin@chatkara-saas.io` | `Admin@1234` | `/super-admin` |
| Tenant 2 Owner (Isolation Test) | `owner@spiceroute.in` | `Spice@1234` | `/dashboard` |

## Key Routes

- `/` — Modern Indian hospitality landing page, SaaS entry point & `BASIC / STANDARD / PREMIUM` package showcase
- `/menu` — Customer digital menu (Dine-In / Takeaway / Delivery)
- `/t/chk-bandra-t01` .. `/t/chk-bandra-t10` — Unique Table 01–10 QR code menus with animated welcome screen (`prefers-reduced-motion` safe)
- `/track/CHK-LIVE-01?token=trk-live-t03` — Protected real-time customer order tracking (`NEW → ACCEPTED → PREPARING → READY → COLLECTED → SERVED`) & feedback
- `/reservations` — Public table reservation portal & booking code lookup (`RES-401`)
- `/delivery` — Mobile-first delivery rider portal
- `/register` — Multi-tenant SaaS restaurant registration & onboarding
- `/login` — Staff login (Gmail-friendly) + password reset modal
- `/dashboard` — Owner/Manager Command Center (live IST SQL KPIs, Recharts, branch switcher)
- `/dashboard/kds` — Dark tablet-first Kitchen Display System with Web Audio chime/volume control, visual flash alerts, and **Ready for Pickup & Waiter Table Handoff** panel (`COLLECTED` → `SERVED`, duplicate-guard `409`)
- `/dashboard/pos` — Cashier/POS billing, Pay-at-Counter settlement, walk-in bills, refunds & GST receipts
- `/dashboard/menu` — Complete Menu & Category Editor (edit dishes, variants, add-ons, image upload, archive/restore)
- `/dashboard/tables` — Visual floor plan, edit/enable/disable tables, QR code download, regenerate token & printable QR sheet
- `/dashboard/settings` — Opening hours, GST, and separate **UPI Payment QR** image upload & config
- `/super-admin` — Platform-level SaaS tenant & subscription plan console

## Documentation

- [`docs/SETUP_AND_DEPLOYMENT.md`](docs/SETUP_AND_DEPLOYMENT.md) — Environment, Supabase PostgreSQL migration & deployment
- [`docs/RAZORPAY_INTEGRATION.md`](docs/RAZORPAY_INTEGRATION.md) — Activating live Razorpay UPI/Card checkout & webhooks
- [`docs/THERMAL_PRINTING.md`](docs/THERMAL_PRINTING.md) — 58mm/80mm KOT printing & silent auto-print bridges
- [`docs/SECURITY_MODEL.md`](docs/SECURITY_MODEL.md) — Auth, RBAC, tenant isolation, accounting & idempotency guarantees
