import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { settlePaymentAtomic } from "@/lib/services/payments";
import { generateId } from "@/lib/utils";

/**
 * Clearly labeled DEMO PAYMENT simulator for local development / missing Razorpay credentials.
 * Checks restaurant's `demo_payments_enabled` setting and order trackingToken before confirming.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderNumber = String(body.orderNumber || "");
    const trackingToken = String(body.trackingToken || "");
    const outcome = body.outcome === "FAIL" ? "FAIL" : "SUCCESS";

    if (!orderNumber || !trackingToken) {
      return NextResponse.json({ error: "orderNumber and trackingToken are required" }, { status: 400 });
    }

    const db = getDb();
    const row = db
      .prepare(
        `SELECT o.id AS order_id, o.restaurant_id, o.branch_id, o.tracking_token,
                p.id AS payment_id, p.status AS payment_status,
                s.demo_payments_enabled
         FROM orders o
         JOIN payments p ON p.order_id = o.id
         LEFT JOIN restaurant_settings s ON s.restaurant_id = o.restaurant_id
         WHERE o.order_number = ?
         ORDER BY p.created_at DESC LIMIT 1`
      )
      .get(orderNumber) as
      | {
          order_id: string;
          restaurant_id: string;
          branch_id: string;
          tracking_token: string;
          payment_id: string;
          payment_status: string;
          demo_payments_enabled: number | null;
        }
      | undefined;

    if (!row || row.tracking_token !== trackingToken) {
      return NextResponse.json({ error: "Invalid order or tracking token" }, { status: 403 });
    }
    if (row.demo_payments_enabled === 0) {
      return NextResponse.json({ error: "Demo payments are disabled for this restaurant." }, { status: 403 });
    }

    if (outcome === "FAIL") {
      db.prepare(`UPDATE payments SET status = 'FAILED', is_demo_payment = 1, updated_at = datetime('now') WHERE id = ?`).run(row.payment_id);
      db.prepare(`UPDATE orders SET payment_status = 'FAILED', updated_at = datetime('now') WHERE id = ?`).run(row.order_id);
      return NextResponse.json({ ok: true, demo: true, status: "FAILED", message: "Simulated payment failure recorded." });
    }

    const method = body.method === "UPI_QR" ? "UPI_QR" : "RAZORPAY_DEMO";
    const gatewayPaymentId = `${method === "UPI_QR" ? "demo_upi" : "demo_rzp"}_${generateId("pay")}`;
    const result = withTransaction((tx) =>
      settlePaymentAtomic(tx, {
        paymentId: row.payment_id,
        restaurantId: row.restaurant_id,
        branchId: row.branch_id,
        method,
        gatewayPaymentId,
        isDemoPayment: true,
        actorName: method === "UPI_QR" ? "UPI QR Demo Confirmation" : "Razorpay Demo Simulator",
      })
    );

    return NextResponse.json({
      ok: true,
      demo: true,
      method,
      status: "PAID",
      gatewayPaymentId,
      message: "DEMO PAYMENT ONLY — no real money was charged.",
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Demo payment failed" },
      { status: 400 }
    );
  }
}
