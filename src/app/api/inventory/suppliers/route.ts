import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { generateId } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("inventory:manage");
    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) return NextResponse.json({ error: "Supplier name required" }, { status: 400 });
    const id = generateId("sup");
    getDb()
      .prepare(
        `INSERT INTO suppliers (id, restaurant_id, name, contact_person, phone, email, address, category)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, user.restaurantId, name, body.contactPerson || null, body.phone || null, body.email || null, body.address || null, body.category || "Produce");
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
