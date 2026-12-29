import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { settlePaymentAtomic } from "@/lib/services/payments";
import { generateId } from "@/lib/utils";

/**
 * Authoritative Razorpay Payment Webhook Handler
 * --------------------------------------------------------------------------
 * Verifies X-Razorpay-Signature (HMAC-SHA256) against RAW request body using
 * RAZORPAY_WEBHOOK_SECRET. Guarantees idempotency via webhook_events table.
 * Only verified payment.captured events promote AWAITING_PAYMENT -> NEW.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "RAZORPAY_WEBHOOK_SECRET is not configured on the server." },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";
  if (!signature) {
    return NextResponse.json({ error: "Missing webhook signature" }, { status: 401 });
  }

  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
  }

  const eventType = String(payload.event || "");
  const eventId = req.headers.get("x-razorpay-event-id") || `${eventType}:${crypto.createHash("sha256").update(rawBody).digest("hex").slice(0, 24)}`;

  const db = getDb();
  const existing = db
    .prepare(`SELECT id FROM webhook_events WHERE provider = 'RAZORPAY' AND event_id = ?`)
    .get(eventId);
  if (existing) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const entity = ((payload.payload as Record<string, unknown> | undefined)?.payment as Record<string, unknown> | undefined)
    ?.entity as Record<string, unknown> | undefined;
  const rzpOrderId = entity?.order_id ? String(entity.order_id) : "";
  const rzpPaymentId = entity?.id ? String(entity.id) : "";

  try {
    withTransaction((tx) => {
      tx.prepare(
        `INSERT INTO webhook_events (id, provider, event_id, event_type, payload_json)
         VALUES (?, 'RAZORPAY', ?, ?, ?)`
      ).run(generateId("wh"), eventId, eventType, rawBody.slice(0, 15000));

      if (!rzpOrderId) return;

      const row = tx
        .prepare(
          `SELECT p.id AS payment_id, p.order_id, o.restaurant_id, o.branch_id
           FROM payments p JOIN orders o ON o.id = p.order_id
           WHERE p.gateway_order_id = ? LIMIT 1`
        )
        .get(rzpOrderId) as
        | { payment_id: string; order_id: string; restaurant_id: string; branch_id: string }
        | undefined;
      if (!row) return;

      if (eventType === "payment.captured" || eventType === "order.paid") {
        settlePaymentAtomic(tx, {
          paymentId: row.payment_id,
          restaurantId: row.restaurant_id,
          branchId: row.branch_id,
          method: "RAZORPAY_ONLINE",
          gatewayPaymentId: rzpPaymentId || undefined,
          gatewaySignature: signature,
          isDemoPayment: false,
          verifiedByWebhook: true,
          actorName: "Razorpay Webhook",
          idempotencyKey: `rzp-wh:${eventId}`,
        });
      } else if (eventType === "payment.failed") {
        tx.prepare(`UPDATE payments SET status = 'FAILED', updated_at = datetime('now') WHERE id = ? AND status = 'PENDING'`).run(
          row.payment_id
        );
        tx.prepare(`UPDATE orders SET payment_status = 'FAILED', updated_at = datetime('now') WHERE id = ? AND payment_status = 'PENDING'`).run(
          row.order_id
        );
      }
    });

    return NextResponse.json({ ok: true, event: eventType });
  } catch (err) {
    db.prepare(
      `INSERT INTO error_logs (id, severity, source, message, metadata_json) VALUES (?, 'ERROR', 'RAZORPAY_WEBHOOK', ?, ?)`
    ).run(generateId("err"), err instanceof Error ? err.message : "Webhook processing failed", JSON.stringify({ eventType, eventId }));
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
