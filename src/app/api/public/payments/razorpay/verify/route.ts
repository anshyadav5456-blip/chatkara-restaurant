import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import {
  isRazorpayLiveConfigured,
  settlePaymentAtomic,
  verifyRazorpaySignature,
} from "@/lib/services/payments";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { orderNumber, trackingToken, razorpayOrderId, razorpayPaymentId, razorpaySignature } = body;

    if (!isRazorpayLiveConfigured()) {
      return NextResponse.json(
        { error: "Live Razorpay verification is unavailable without server credentials." },
        { status: 400 }
      );
    }
    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json({ error: "Incomplete Razorpay signature payload" }, { status: 400 });
    }

    const db = getDb();
    const row = db
      .prepare(
        `SELECT o.id AS order_id, o.restaurant_id, o.branch_id, o.tracking_token,
                p.id AS payment_id, p.gateway_order_id
         FROM orders o JOIN payments p ON p.order_id = o.id
         WHERE o.order_number = ? ORDER BY p.created_at DESC LIMIT 1`
      )
      .get(orderNumber) as
      | {
          order_id: string;
          restaurant_id: string;
          branch_id: string;
          tracking_token: string;
          payment_id: string;
          gateway_order_id: string | null;
        }
      | undefined;

    if (!row || row.tracking_token !== trackingToken || row.gateway_order_id !== razorpayOrderId) {
      return NextResponse.json({ error: "Order mismatch or unauthorized request" }, { status: 403 });
    }

    const valid = verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    if (!valid) {
      db.prepare(`UPDATE payments SET status = 'FAILED', updated_at = datetime('now') WHERE id = ?`).run(row.payment_id);
      return NextResponse.json({ error: "Invalid payment signature. Transaction rejected." }, { status: 400 });
    }

    const result = withTransaction((tx) =>
      settlePaymentAtomic(tx, {
        paymentId: row.payment_id,
        restaurantId: row.restaurant_id,
        branchId: row.branch_id,
        method: "RAZORPAY_ONLINE",
        gatewayPaymentId: razorpayPaymentId,
        gatewaySignature: razorpaySignature,
        isDemoPayment: false,
        actorName: "Razorpay Server Verify",
        idempotencyKey: `rzp:${razorpayPaymentId}`,
      })
    );

    return NextResponse.json({ ok: true, verified: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payment verification failed" },
      { status: 500 }
    );
  }
}
