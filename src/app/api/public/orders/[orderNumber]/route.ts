import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const token = req.nextUrl.searchParams.get("token");
  const db = getDb();

  const order = db
    .prepare(
      `SELECT
         o.id, o.order_number, o.tracking_token, o.restaurant_id, o.branch_id,
         o.order_type, o.status, o.payment_status, o.payment_method,
         o.subtotal, o.discount_amount, o.tax_rate_percent, o.tax_amount,
         o.service_charge, o.packaging_fee, o.delivery_fee, o.total_amount,
         o.customer_name, o.delivery_address, o.notes, o.is_demo,
         o.waiter_name, o.collected_at, o.served_at,
         o.created_at, o.accepted_at, o.preparing_at, o.ready_at, o.completed_at,
         r.name AS restaurant_name, r.phone AS restaurant_phone, r.gstin,
         b.name AS branch_name, b.address AS branch_address, b.city AS branch_city,
         t.table_number
       FROM orders o
       JOIN restaurants r ON r.id = o.restaurant_id
       JOIN branches b ON b.id = o.branch_id
       LEFT JOIN restaurant_tables t ON t.id = o.table_id
       WHERE o.order_number = ?`
    )
    .get(orderNumber) as { id: string; tracking_token: string; restaurant_id: string } & Record<string, unknown> | undefined;

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  // Protect customer orders so unauthorized parties cannot read arbitrary orders
  const staffUser = await getCurrentUser();
  const isAuthorizedStaff =
    staffUser && staffUser.restaurantId === order.restaurant_id;
  const isAuthorizedCustomer = token && token === order.tracking_token;

  if (!isAuthorizedStaff && !isAuthorizedCustomer) {
    return NextResponse.json(
      { error: "Access denied. Please use the tracking link provided when you placed this order." },
      { status: 403 }
    );
  }

  const items = db
    .prepare(`SELECT id, item_name, variant_name, addons_json, quantity, unit_price, addons_total, line_total, instructions, prep_status FROM order_items WHERE order_id = ?`)
    .all(order.id);
  const events = db
    .prepare(`SELECT id, event_type, message, actor_name, created_at FROM order_events WHERE order_id = ? ORDER BY created_at ASC`)
    .all(order.id);
  const payment = db
    .prepare(`SELECT id, status, method, is_demo_payment, receipt_number, gateway_payment_id, paid_at FROM payments WHERE order_id = ? ORDER BY created_at DESC LIMIT 1`)
    .get(order.id);
  const delivery = db
    .prepare(`SELECT d.status, d.address, u.full_name AS driver_name, u.phone AS driver_phone FROM deliveries d LEFT JOIN users u ON u.id = d.driver_id WHERE d.order_id = ?`)
    .get(order.id);
  const existingReview = db
    .prepare(`SELECT id, overall_rating, comment, created_at FROM reviews WHERE order_id = ? LIMIT 1`)
    .get(order.id);

  // Strip sensitive tracking_token from response unless caller already has it
  const { tracking_token: _tok, ...safeOrder } = order;
  void _tok;

  return NextResponse.json({
    order: safeOrder,
    items,
    events,
    payment,
    delivery,
    existingReview,
  });
}
