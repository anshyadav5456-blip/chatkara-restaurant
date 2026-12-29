# VELTRX × CHATKARA RESTAURANT — Security Audit Report

**Audit Date:** 2026-12-29  
**Scope:** Full-stack Next.js application (`main`), API routes, SQLite WAL engine, and Supabase PostgreSQL migration (`0002_veltrx_production_schema_rls.sql`).

## Controls Verified (Implemented in Code)
1. **Row Level Security (RLS):** Enabled on every tenant-owned table and platform table in `supabase/migrations/0002_veltrx_production_schema_rls.sql` (21 tables). `webhook_events` denies all client access (`USING (FALSE)`).
2. **Server-Side Role Authorization:** Every API route validates session cookie + role permission (`requireTenantUser` / `requireRole`) strictly on the server. Frontend button hiding is never trusted as security.
3. **Authentication & Passwords:** `scrypt` per-user salted password hashing (`src/lib/auth/password.ts`). Sessions persisted server-side in `sessions` table with HMAC-signed `HttpOnly` cookie, expiration, and logout revocation.
4. **Cross-Tenant Isolation:** Every tenant SQL query scopes by `user.restaurantId` resolved strictly from the verified server session (never client-supplied `restaurant_id`).
5. **Payment-Before-Order-Confirm:** Online payment orders (`RAZORPAY_ONLINE`, `UPI_QR`, `UPI`, `CARD`, `RAZORPAY_DEMO`) start in `AWAITING_PAYMENT` when `require_online_prepayment = 1` (default). Kitchen queries exclude `AWAITING_PAYMENT`, and `transitionOrderStatus` rejects premature acceptance with HTTP `409`.
6. **Authoritative Webhook Verification:** `/api/webhooks/razorpay` computes HMAC-SHA256 over the raw request body using `RAZORPAY_WEBHOOK_SECRET`, compares via `crypto.timingSafeEqual`, and deduplicates via `webhook_events` unique `(provider, event_id)`.
7. **Idempotency & Duplicate Prevention:** Orders accept `idempotencyKey` (`UNIQUE` DB constraint); settlements & loyalty points use unique idempotency keys.
8. **Input Validation & Parameterized SQL:** Zod schemas validate payloads (`src/lib/validators/schemas.ts`); all queries use bound parameters (`?`).
9. **Rate Limiting:** Applied on `/api/auth/login` and `/api/public/orders`.
10. **Audit Logging:** Login, order creation, status updates, rejections, settings edits, payments, tenant onboarding, and suspensions log to `audit_logs`. Kitchen changes additionally log to `kitchen_events`.
11. **Super Admin Security:** `/super-admin` requires server-verified `role = 'SUPER_ADMIN'` via `/super-admin/login` (zero hidden frontend passwords or magic URLs). Customer PII is omitted from Super Admin API responses.

## Static GitHub Pages Security Distinction
- The `gh-pages` branch hosts a **client-side static preview** (`localStorage`). Its secret URLs + client-side SHA-256 passcodes deter casual browsing only and are **NOT** production security. Never put real customer data or live keys on GitHub Pages.

## Remaining Hardening Recommendations Before Public Commercial Scale
- Move rate limiter (`src/lib/auth/rate-limit.ts`) from in-memory Map to Redis/Upstash when running multiple server replicas.
- Enable Content-Security-Policy (CSP) and HSTS headers at the reverse proxy / hosting platform.
- Add automated dependency scanning (`npm audit`) and periodic secret rotation (`SESSION_SECRET`, Razorpay keys).
- Conduct an external penetration test before processing high-volume PCI/UPI traffic.
