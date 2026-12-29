import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { reviewCreateSchema } from "@/lib/validators/schemas";
import { generateId } from "@/lib/utils";
import { createNotification } from "@/lib/services/audit";
import { emitRealtimeEvent } from "@/lib/realtime/bus";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = reviewCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid review" }, { status: 400 });
    }
    const d = parsed.data;
    const db = getDb();

    const order = db
      .prepare(
        `SELECT id, restaurant_id, branch_id, customer_id, customer_name, tracking_token, status
         FROM orders WHERE order_number = ?`
      )
      .get(d.orderNumber) as
      | {
          id: string;
          restaurant_id: string;
          branch_id: string;
          customer_id: string | null;
          customer_name: string | null;
          tracking_token: string;
          status: string;
        }
      | undefined;

    if (!order || order.tracking_token !== d.trackingToken) {
      return NextResponse.json({ error: "Unauthorized order reference" }, { status: 403 });
    }
    const dup = db.prepare(`SELECT id FROM reviews WHERE order_id = ?`).get(order.id);
    if (dup) {
      return NextResponse.json({ error: "Feedback has already been submitted for this order." }, { status: 409 });
    }

    const isComplaint = d.overallRating <= 2 ? 1 : 0;
    const id = generateId("rev");
    db.prepare(
      `INSERT INTO reviews (id, restaurant_id, branch_id, order_id, customer_id, customer_name, overall_rating, food_rating, service_rating, delivery_rating, comment, suggestion, is_complaint, complaint_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      order.restaurant_id,
      order.branch_id,
      order.id,
      order.customer_id,
      order.customer_name || "Guest",
      d.overallRating,
      d.foodRating ?? d.overallRating,
      d.serviceRating ?? d.overallRating,
      d.deliveryRating ?? null,
      d.comment?.trim() || null,
      d.suggestion?.trim() || null,
      isComplaint,
      isComplaint ? "OPEN" : null
    );

    createNotification(db, {
      restaurantId: order.restaurant_id,
      branchId: order.branch_id,
      targetRole: "MANAGER",
      category: "REVIEW",
      title: isComplaint ? `Low Rating Complaint (${d.overallRating}★)` : `New ${d.overallRating}★ Review`,
      message: `${order.customer_name || "Guest"} reviewed order ${d.orderNumber}.`,
      severity: isComplaint ? "ERROR" : "SUCCESS",
      linkUrl: "/dashboard/reviews",
    });

    emitRealtimeEvent({
      type: "review.created",
      restaurantId: order.restaurant_id,
      branchId: order.branch_id,
      payload: { id, overallRating: d.overallRating, isComplaint: Boolean(isComplaint) },
    });

    return NextResponse.json({ ok: true, id, isComplaint: Boolean(isComplaint) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to save review" }, { status: 500 });
  }
}
