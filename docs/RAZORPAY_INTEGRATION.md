# Razorpay Live Gateway Integration Guide

By default, when `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are unset, Chatkara operates in clearly labeled **Demo Payment Mode** so full checkout, POS reconciliation, inventory deduction, and loyalty awards can be tested safely with zero real charges.

## Activating Live Payments

1. Create a Razorpay Merchant Account (Test or Live mode) and generate API Keys.
2. Set server-side environment variables:
   ```env
   RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxx
   RAZORPAY_KEY_SECRET=your_secret_never_commit
   NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxx
   RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
   ```
3. Restart the Next.js server.
   - `POST /api/public/payments/razorpay/create-order` automatically creates an authoritative Razorpay order using server-calculated paise (`Math.round(order.total_amount * 100)`).
   - `POST /api/public/payments/razorpay/verify` validates `HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)` using `crypto.timingSafeEqual` before marking the order `PAID`.
4. For production reliability, disable Demo Payments inside **Dashboard → Settings & SaaS** (`demoPaymentsEnabled = false`).
5. Unverified or mismatched signatures are rejected with HTTP `400` and recorded as `FAILED`.
