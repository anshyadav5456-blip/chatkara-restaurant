# Security, Multi-Tenancy & Accounting Guarantees

1. **Password Storage:** Salted `scrypt` (64-byte derived key) verified with `crypto.timingSafeEqual`.
2. **Sessions:** Opaque 256-bit random session tokens hashed with HMAC-SHA256 before DB storage in `sessions`. Cookies are `HttpOnly`, `SameSite=Lax` (and `Secure` when `COOKIE_SECURE=true`).
3. **Strict Multi-Tenant Isolation:** Every tenant API query filters explicitly by `user.restaurantId` derived server-side from the authenticated session — client-supplied `restaurantId` values are ignored for staff routes.
4. **Branch-Level Permissions:** Only `OWNER` may switch across branches within their own restaurant; `MANAGER`, `CASHIER`, `KITCHEN`, and `DELIVERY` are pinned to their assigned `branch_id`.
5. **Protected Customer Tracking:** `/api/public/orders/[orderNumber]` requires either the unguessable per-order `tracking_token` or an authenticated staff session from the owning restaurant.
6. **Server-Side Pricing Authority:** Client cart prices, tax totals, and discounts are **never** trusted; `createOrderAtomic()` recomputes every item, variant, add-on, promo code, loyalty redemption, GST, service charge, packaging, and delivery fee inside a single SQL transaction.
7. **Idempotency & Concurrency:** Orders accept `idempotencyKey`, inventory deductions enforce `order-deduct:<orderId>:<ingredientId>` unique keys, and loyalty points enforce `loyalty-earn:<orderId>` unique keys.
8. **Negative Stock Protection:** Stock adjustments reject deductions that would drop below zero; order deductions clamp at zero and emit low-stock notifications.
9. **Strict Accounting:** Unpaid `PAY_AT_COUNTER` orders are excluded from Collected Sales/Revenue until settled & marked `PAID`. COGS and Operating Expenses are deducted separately to report Gross Profit and Estimated Net Profit accurately.
10. **Secure Uploads:** `/api/upload` checks role (`menu:manage`), MIME allowlist (`jpeg/png/webp`), 5 MB size cap, AND binary magic bytes before writing files.
11. **Super Admin Separation:** `/super-admin` and `/api/super-admin` require `SUPER_ADMIN` role and intentionally expose only aggregate tenant metrics without leaking guest PII.
