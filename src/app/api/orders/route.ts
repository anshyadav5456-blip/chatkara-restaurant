import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import {
  handleApiError,
  requireTenantUser,
  resolveScopedBranchId,
} from "@/lib/auth/rbac";
import { createOrderSchema } from "@/lib/validators/schemas";
import { createOrderAtomic } from "@/lib/services/orders";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("orders:view");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), true);
    const statusParam = req.nextUrl.searchParams.get("status");
    const typeParam = req.nextUrl.searchParams.get("type");
    const search = req.nextUrl.searchParams.get("search")?.trim();
    const limit = Math.min(200, Math.max(1, Number(req.nextUrl.searchParams.get("limit") || 80)));

    const where: string[] = ["o.restaurant_id = ?"];
    const args: unknown[] = [user.restaurantId];

    if (branchId) {
      where.push("o.branch_id = ?");
      args.push(branchId);
    }
    if (user.role === "KITCHEN") {
      where.push("o.status != 'AWAITING_PAYMENT'");
    }
    if (statusParam && statusParam !== "ALL") {
      const list = statusParam.split(",").map((s) => s.trim()).filter(Boolean);
      if (list.length > 0) {
        where.push(`o.status IN (${list.map(() => "?").join(",")})`);
        args.push(...list);
      }
    }
    if (typeParam && typeParam !== "ALL") {
      where.push("o.order_type = ?");
      args.push(typeParam);
    }
    if (search) {
      where.push("(o.order_number LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ? OR COALESCE(t.table_number,'') LIKE ?)");
      const like = `%${search}%`;
      args.push(like, like, like, like);
    }

    const db = getDb();
    const orders = db
      .prepare(
        `SELECT o.*, t.table_number, b.name AS branch_name,
                (SELECT p.id FROM payments p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1) AS payment_id,
                (SELECT p.receipt_number FROM payments p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1) AS receipt_number
         FROM orders o
         LEFT JOIN restaurant_tables t ON t.id = o.table_id
         JOIN branches b ON b.id = o.branch_id
         WHERE ${where.join(" AND ")}
         ORDER BY datetime(o.created_at) DESC
         LIMIT ?`
      )
      .all(...args, limit) as { id: string }[];

    const itemsByOrder = new Map<string, unknown[]>();
    if (orders.length > 0) {
      const ids = orders.map((o) => o.id);
      const ph = ids.map(() => "?").join(",");
      const allItems = db
        .prepare(`SELECT * FROM order_items WHERE order_id IN (${ph}) ORDER BY created_at ASC`)
        .all(...ids) as { order_id: string }[];
      for (const it of allItems) {
        const list = itemsByOrder.get(it.order_id) ?? [];
        list.push(it);
        itemsByOrder.set(it.order_id, list);
      }
    }

    return NextResponse.json({
      orders: orders.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("orders:create");
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const branchId = resolveScopedBranchId(user, d.branchId, false);
    if (!branchId) {
      return NextResponse.json({ error: "Select a branch to create an order" }, { status: 400 });
    }

    const result = withTransaction((tx) =>
      createOrderAtomic(tx, {
        restaurantId: user.restaurantId,
        branchId,
        tableId: d.tableId ?? null,
        orderType: d.orderType,
        paymentMethod: d.paymentMethod,
        customerName: d.customerName,
        customerPhone: d.customerPhone,
        customerEmail: d.customerEmail || null,
        deliveryAddress: d.deliveryAddress,
        deliveryInstructions: d.deliveryInstructions,
        notes: d.notes,
        discountCode: d.discountCode,
        discountAmount: d.discountAmount,
        redeemPoints: d.redeemPoints,
        idempotencyKey: d.idempotencyKey,
        source: "POS",
        actorUserId: user.id,
        actorName: user.fullName,
        items: d.items,
      })
    );

    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
