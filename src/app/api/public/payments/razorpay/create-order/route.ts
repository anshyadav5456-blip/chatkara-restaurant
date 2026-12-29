import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isRazorpayLiveConfigured } from "@/lib/services/payments";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderNumber = String(body.orderNumber || "");
    const trackingToken = String(body.trackingToken || "");

    const db = getDb();
    const order = db
      .prepare(`SELECT id, order_number, total_amount, tracking_token, payment_status FROM orders WHERE order_number = ?`)
      .get(orderNumber) as
      | { id: string; order_number: string; total_amount: number; tracking_token: string; payment_status: string }
      | undefined;

    if (!order || order.tracking_token !== trackingToken) {
      return NextResponse.json({ error: "Invalid order or tracking token" }, { status: 403 });
    }
    if (order.payment_status === "PAID") {
      return NextResponse.json({ error: "Order is already paid" }, { status: 409 });
    }

    if (!isRazorpayLiveConfigured()) {
      return NextResponse.json({
        mode: "DEMO",
        configured: false,
        message: "RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not configured. Use clearly labeled Demo Mode payment or Pay at Counter.",
        amountPaise: Math.round(order.total_amount * 100),
        currency: "INR",
        orderNumber: order.order_number,
      });
    }

    const keyId = process.env.RAZORPAY_KEY_ID!;
    const keySecret = process.env.RAZORPAY_KEY_SECRET!;
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(order.total_amount * 100),
        currency: "INR",
        receipt: order.order_number,
      }),
    });

    if (!rzpRes.ok) {
      const errText = await rzpRes.text();
      return NextResponse.json({ error: `Razorpay API error: ${errText}` }, { status: 502 });
    }

    const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string };
    db.prepare(`UPDATE payments SET gateway = 'RAZORPAY_ONLINE', gateway_order_id = ?, updated_at = datetime('now') WHERE order_id = ?`).run(
      rzpOrder.id,
      order.id
    );

    return NextResponse.json({
      mode: "LIVE",
      configured: true,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || keyId,
      razorpayOrderId: rzpOrder.id,
      amountPaise: rzpOrder.amount,
      currency: rzpOrder.currency,
      orderNumber: order.order_number,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to initialize Razorpay order" },
      { status: 500 }
    );
  }
}
