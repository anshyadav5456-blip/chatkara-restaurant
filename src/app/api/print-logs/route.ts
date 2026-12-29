import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";

export async function GET() {
  try {
    const user = await requireTenantUser("printing:use");
    const logs = getDb()
      .prepare(
        `SELECT pl.*, o.order_number, o.order_type, u.full_name AS actor_name
         FROM print_logs pl
         LEFT JOIN orders o ON o.id = pl.order_id
         LEFT JOIN users u ON u.id = pl.printed_by
         WHERE pl.restaurant_id = ?
         ORDER BY pl.created_at DESC LIMIT 60`
      )
      .all(user.restaurantId);
    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
