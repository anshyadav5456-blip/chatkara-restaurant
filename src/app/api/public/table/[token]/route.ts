import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const db = getDb();

  const table = db
    .prepare(
      `SELECT
         t.id, t.table_number, t.label, t.section, t.capacity, t.qr_token, t.status,
         t.restaurant_id, t.branch_id,
         r.name AS restaurant_name, r.slug AS restaurant_slug, r.tagline, r.status AS restaurant_status,
         b.name AS branch_name, b.city AS branch_city, b.address AS branch_address
       FROM restaurant_tables t
       JOIN restaurants r ON r.id = t.restaurant_id
       JOIN branches b ON b.id = t.branch_id
       WHERE t.qr_token = ? AND t.is_active = 1 AND b.is_active = 1`
    )
    .get(token) as { restaurant_status: string } & Record<string, unknown> | undefined;

  if (!table || table.restaurant_status === "SUSPENDED") {
    return NextResponse.json({ error: "Invalid or inactive table QR code." }, { status: 404 });
  }

  return NextResponse.json({ table });
}
