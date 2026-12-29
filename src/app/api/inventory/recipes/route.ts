import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { generateId } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("inventory:manage");
    const body = await req.json();
    const { menuItemId, ingredientName, quantityPerUnit, unit } = body;
    if (!menuItemId || !ingredientName || Number(quantityPerUnit) <= 0) {
      return NextResponse.json({ error: "Valid menu item, ingredient name, and quantity required" }, { status: 400 });
    }
    const db = getDb();
    const item = db.prepare(`SELECT id FROM menu_items WHERE id = ? AND restaurant_id = ?`).get(menuItemId, user.restaurantId);
    if (!item) return NextResponse.json({ error: "Menu item not found" }, { status: 404 });

    const id = generateId("rcp");
    db.prepare(
      `INSERT INTO recipes (id, restaurant_id, menu_item_id, ingredient_name, quantity_per_unit, unit)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(menu_item_id, ingredient_name) DO UPDATE SET quantity_per_unit = excluded.quantity_per_unit, unit = excluded.unit`
    ).run(id, user.restaurantId, menuItemId, String(ingredientName).trim(), Number(quantityPerUnit), String(unit || "kg"));
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
