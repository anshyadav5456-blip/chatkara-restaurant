import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { emitRealtimeEvent } from "@/lib/realtime/bus";
import { isValidImageUrl, generateId } from "@/lib/utils";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("menu:manage");
    const { id } = await context.params;
    const body = await req.json();
    const db = getDb();

    const item = db
      .prepare(`SELECT id FROM menu_items WHERE id = ? AND restaurant_id = ?`)
      .get(id, user.restaurantId);
    if (!item) return NextResponse.json({ error: "Menu item not found" }, { status: 404 });

    if (body.branchOverride && body.branchId) {
      db.prepare(
        `INSERT INTO branch_menu_overrides (id, branch_id, menu_item_id, price_override, is_available, is_sold_out)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(branch_id, menu_item_id) DO UPDATE SET
           price_override = excluded.price_override,
           is_available = excluded.is_available,
           is_sold_out = excluded.is_sold_out`
      ).run(
        generateId("bmo"),
        body.branchId,
        id,
        body.priceOverride ?? null,
        body.isAvailable === false ? 0 : 1,
        body.isSoldOut ? 1 : 0
      );
    } else {
      if (body.imageUrl && !isValidImageUrl(body.imageUrl)) {
        return NextResponse.json({ error: "Invalid image URL" }, { status: 400 });
      }
      db.prepare(
        `UPDATE menu_items SET
           name = COALESCE(?, name),
           category_id = COALESCE(?, category_id),
           description = COALESCE(?, description),
           image_url = COALESCE(?, image_url),
           base_price = COALESCE(?, base_price),
           cost_price = COALESCE(?, cost_price),
           is_veg = COALESCE(?, is_veg),
           spice_level = COALESCE(?, spice_level),
           prep_time_min = COALESCE(?, prep_time_min),
           allergens = COALESCE(?, allergens),
           ingredients_info = COALESCE(?, ingredients_info),
           is_available = COALESCE(?, is_available),
           is_sold_out = COALESCE(?, is_sold_out),
           is_featured = COALESCE(?, is_featured),
           is_archived = COALESCE(?, is_archived),
           updated_at = datetime('now')
         WHERE id = ? AND restaurant_id = ?`
      ).run(
        body.name ?? null,
        body.categoryId ?? null,
        body.description ?? null,
        body.imageUrl ?? null,
        body.basePrice !== undefined ? Number(body.basePrice) : null,
        body.costPrice !== undefined ? Number(body.costPrice) : null,
        body.isVeg !== undefined ? (body.isVeg ? 1 : 0) : null,
        body.spiceLevel ?? null,
        body.prepTimeMin !== undefined ? Number(body.prepTimeMin) : null,
        body.allergens ?? null,
        body.ingredientsInfo ?? null,
        body.isAvailable !== undefined ? (body.isAvailable ? 1 : 0) : null,
        body.isSoldOut !== undefined ? (body.isSoldOut ? 1 : 0) : null,
        body.isFeatured !== undefined ? (body.isFeatured ? 1 : 0) : null,
        body.isArchived !== undefined ? (body.isArchived ? 1 : 0) : null,
        id,
        user.restaurantId
      );

      if (Array.isArray(body.variants)) {
        db.prepare(`DELETE FROM menu_variants WHERE menu_item_id = ?`).run(id);
        body.variants.forEach((v: { name: string; priceDelta: number; isDefault?: boolean }, idx: number) => {
          if (v.name?.trim()) {
            db.prepare(`INSERT INTO menu_variants (id, menu_item_id, name, price_delta, is_default, sort_order) VALUES (?, ?, ?, ?, ?, ?)`).run(
              generateId("var"), id, v.name.trim(), Number(v.priceDelta || 0), v.isDefault ? 1 : 0, idx
            );
          }
        });
      }
      if (Array.isArray(body.addons)) {
        db.prepare(`DELETE FROM menu_addons WHERE menu_item_id = ?`).run(id);
        body.addons.forEach((a: { name: string; price: number }) => {
          if (a.name?.trim()) {
            db.prepare(`INSERT INTO menu_addons (id, menu_item_id, name, price, is_available) VALUES (?, ?, ?, ?, 1)`).run(
              generateId("add"), id, a.name.trim(), Number(a.price || 0)
            );
          }
        });
      }
    }

    emitRealtimeEvent({ type: "menu.updated", restaurantId: user.restaurantId, payload: { itemId: id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("menu:manage");
    const { id } = await context.params;
    const db = getDb();
    db.prepare(`DELETE FROM menu_items WHERE id = ? AND restaurant_id = ?`).run(id, user.restaurantId);
    emitRealtimeEvent({ type: "menu.updated", restaurantId: user.restaurantId, payload: { itemId: id, deleted: true } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
