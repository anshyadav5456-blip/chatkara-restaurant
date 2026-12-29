import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  handleApiError,
  requireTenantUser,
  resolveScopedBranchId,
} from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("payments:view");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), true);
    const status = req.nextUrl.searchParams.get("status");
    const db = getDb();

    const where = ["p.restaurant_id = ?"];
    const args: unknown[] = [user.restaurantId];
    if (branchId) {
      where.push("p.branch_id = ?");
      args.push(branchId);
    }
    if (status && status !== "ALL") {
      where.push("p.status = ?");
      args.push(status);
    }

    const payments = db
      .prepare(
        `SELECT p.*, o.order_number, o.order_type, o.customer_name, o.status AS order_status,
                o.subtotal, o.discount_amount, o.tax_amount, o.service_charge, o.packaging_fee, o.delivery_fee,
                t.table_number, u.full_name AS collected_by_name, b.name AS branch_name
         FROM payments p
         JOIN orders o ON o.id = p.order_id
         JOIN branches b ON b.id = p.branch_id
         LEFT JOIN restaurant_tables t ON t.id = o.table_id
         LEFT JOIN users u ON u.id = p.collected_by
         WHERE ${where.join(" AND ")}
         ORDER BY p.created_at DESC LIMIT 120`
      )
      .all(...args);

    const transactions = db
      .prepare(
        `SELECT tx.*, o.order_number FROM transactions tx
         LEFT JOIN orders o ON o.id = tx.order_id
         WHERE tx.restaurant_id = ? ${branchId ? "AND tx.branch_id = ?" : ""}
         ORDER BY tx.created_at DESC LIMIT 80`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    return NextResponse.json({ payments, transactions });
  } catch (err) {
    return handleApiError(err);
  }
}
