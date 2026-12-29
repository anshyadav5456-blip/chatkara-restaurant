import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  handleApiError,
  requireTenantUser,
  resolveScopedBranchId,
} from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("reservations:view");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), true);
    const db = getDb();
    const reservations = db
      .prepare(
        `SELECT r.*, t.table_number, b.name AS branch_name
         FROM reservations r
         JOIN branches b ON b.id = r.branch_id
         LEFT JOIN restaurant_tables t ON t.id = r.table_id
         WHERE r.restaurant_id = ? ${branchId ? "AND r.branch_id = ?" : ""}
         ORDER BY r.reservation_date DESC, r.reservation_time ASC LIMIT 120`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    return NextResponse.json({ reservations });
  } catch (err) {
    return handleApiError(err);
  }
}
