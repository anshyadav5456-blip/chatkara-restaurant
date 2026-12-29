# VELTRX × CHATKARA RESTAURANT — Automated Testing Report

**Date:** 2026-12-29  
**Target Build:** `main` branch (`Next.js 16.5.3 Turbopack`, `tsc --noEmit` exit `0`, 53/53 static pages)  
**Test Suite:** `npx tsx scripts/verify-production-15.ts` — **PASS (exit `0`)**

## 15-Scenario Functional & Security Matrix
| # | Scenario | Result | Evidence |
|---|---|---|---|
| 1 | Customer places order (Pay at Counter) | **PASS** | `201 Created`, `status: NEW`, `payment_status: PENDING` |
| 2 | Manager receives the order | **PASS** | Present in Manager `/api/orders?status=NEW` |
| 3 | Kitchen receives the same order | **PASS** | Present in Kitchen `/api/orders?status=NEW` |
| 4 | Kitchen updates preparation status | **PASS** | `ACCEPTED` → `PREPARING` → `READY` logged to `kitchen_events` |
| 5 | Customer sees live status (+ token protection) | **PASS** | Valid token shows `READY`; invalid token blocked (`403`/`404`) |
| 6 | Manager updates menu availability | **PASS** | Marked `itm_samosa_chaat` Sold Out via `PATCH /api/menu/items/...` |
| 7 | Customer sees updated availability | **PASS** | `/api/public/menu` immediately returned `is_sold_out: 1` (then restored) |
| 8 | Owner sees correct paid revenue | **PASS** | Verified `/api/dashboard?preset=today` reflects settled order amount |
| 9 | Unauthorized staff access rejected | **PASS** | Kitchen → `/api/super-admin` `403`, `/api/settings` `403`; Owner → `/api/super-admin` `403`; anon → `/api/orders` `401` |
| 10 | Cross-tenant isolation (Restaurant A ≠ B) | **PASS** | `owner@spiceroute.in` blocked from reading Chatkara order (`404`/`403`) |
| 11 | Duplicate order submission prevented | **PASS** | Replay with same `idempotencyKey` returned `200 duplicate: true` |
| 12 | Payment-before-confirm & webhook security | **PASS** | Online order held in `AWAITING_PAYMENT`, hidden from KDS, Manager accept blocked (`409`), forged/unconfigured webhook rejected (`503`) |
| 13 | Database backup & restore verified | **PASS** | Online SQLite WAL backup + restore passed `PRAGMA integrity_check = ok` (`83` orders) |
| 14 | Simultaneous concurrent orders | **PASS** | 5 parallel requests all succeeded (`201`) with 5 unique order numbers |
| 15 | Network retry safety | **PASS** | Retried request returned exact existing order without loss/duplication |

## Route Smoke Check (`http://127.0.0.1:3000`)
- `200 /`
- `200 /t/chk-bandra-t03` (Customer QR Menu)
- `200 /menu` (General Digital Menu)
- `200 /kitchen/login` (Kitchen Display Login)
- `200 /manager/login` (Manager Desk Login)
- `200 /owner/login` (Owner Dashboard Login)
- `200 /super-admin/login` (VELTRX Super Admin Login)
- `200 /super-admin` (Authenticated `SUPER_ADMIN` only)
- `200 /login` (All-portals workspace directory)

## Bug Caught & Fixed During QA
- `src/app/super-admin/layout.tsx` originally wrapped `/super-admin/login`, causing an infinite redirect when unauthenticated. Resolved by moving protected console files into route group `src/app/super-admin/(protected)/` and re-verifying clean build + `200` on both `/super-admin/login` and authenticated `/super-admin`.

## Live Browser Notes (Prior GitHub Pages Static Demo)
- `https://anshyadav5456-blip.github.io/chatkara-restaurant/` verified earlier for public Customer QR (`29`/`30` live menu sync, mobile `390×844` zero overflow), Manager Today's Overall Sale Table + Add Item, Owner Today/Yesterday/This Month/Previous Month/Oct 2026 filters + UPI QR update → Checkout preview (`0` JS runtime errors).
