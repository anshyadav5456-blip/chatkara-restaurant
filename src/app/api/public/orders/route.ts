import { NextRequest, NextResponse } from "next/server";
import { withTransaction, getDb } from "@/lib/db";
import { createOrderSchema } from "@/lib/validators/schemas";
import { createOrderAtomic } from "@/lib/services/orders";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`public-order:${ip}`, 40, 60_000);
    if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = getDb();

    let restaurantId = d.restaurantId;
    let branchId = d.branchId;
    let tableId: string | null = d.tableId ?? null;

    if (d.tableToken) {
      const tbl = db
        .prepare(`SELECT id, restaurant_id, branch_id FROM restaurant_tables WHERE qr_token = ? AND is_active = 1`)
        .get(d.tableToken) as { id: string; restaurant_id: string; branch_id: string } | undefined;
      if (!tbl) {
        return NextResponse.json({ error: "Invalid table QR code." }, { status: 404 });
      }
      restaurantId = tbl.restaurant_id;
      branchId = tbl.branch_id;
      tableId = tbl.id;
    }

    if (!restaurantId) {
      const defRest = db
        .prepare(`SELECT id FROM restaurants WHERE slug = 'chatkara' LIMIT 1`)
        .get() as { id: string } | undefined;
      restaurantId = defRest?.id;
    }
    if (!restaurantId) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }
    if (!branchId) {
      const defBranch = db
        .prepare(`SELECT id FROM branches WHERE restaurant_id = ? AND is_active = 1 ORDER BY is_flagship DESC LIMIT 1`)
        .get(restaurantId) as { id: string } | undefined;
      branchId = defBranch?.id;
    }
    if (!branchId) {
      return NextResponse.json({ error: "Branch not found" }, { status: 404 });
    }

    const result = withTransaction((tx) =>
      createOrderAtomic(tx, {
        restaurantId: restaurantId!,
        branchId: branchId!,
        tableId,
        orderType: d.orderType,
        paymentMethod: d.paymentMethod,
        customerName: d.customerName,
        customerPhone: d.customerPhone,
        customerEmail: d.customerEmail || null,
        deliveryAddress: d.deliveryAddress,
        deliveryInstructions: d.deliveryInstructions,
        notes: d.notes,
        discountCode: d.discountCode,
        redeemPoints: d.redeemPoints,
        idempotencyKey: d.idempotencyKey,
        source: d.tableToken ? "QR_MENU" : "WEB_MENU",
        items: d.items,
      })
    );

    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (err) {
    console.error("[PUBLIC ORDER]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not place order" },
      { status: 400 }
    );
  }
}
