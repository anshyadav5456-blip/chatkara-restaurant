import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { generateId, slugify } from "@/lib/utils";
import { emitRealtimeEvent } from "@/lib/realtime/bus";

export async function GET() {
  try {
    const user = await requireTenantUser("menu:view");
    const db = getDb();
    const categories = db
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM menu_items m WHERE m.category_id = c.id) AS item_count
         FROM menu_categories c WHERE c.restaurant_id = ? ORDER BY c.sort_order ASC, c.name ASC`
      )
      .all(user.restaurantId);
    return NextResponse.json({ categories });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("menu:manage");
    const body = await req.json();
    const name = String(body.name || "").trim();
    if (name.length < 2) return NextResponse.json({ error: "Category name required" }, { status: 400 });
    const db = getDb();
    const id = generateId("cat");
    db.prepare(
      `INSERT INTO menu_categories (id, restaurant_id, name, slug, description, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, user.restaurantId, name, slugify(name), String(body.description || ""), Number(body.sortOrder || 10));
    emitRealtimeEvent({ type: "menu.updated", restaurantId: user.restaurantId, payload: { categoryId: id } });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireTenantUser("menu:manage");
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "Category id required" }, { status: 400 });
    const name = body.name ? String(body.name).trim() : null;
    getDb()
      .prepare(
        `UPDATE menu_categories
         SET name = COALESCE(?, name),
             slug = COALESCE(?, slug),
             description = COALESCE(?, description),
             is_active = COALESCE(?, is_active)
         WHERE id = ? AND restaurant_id = ?`
      )
      .run(
        name,
        name ? slugify(name) : null,
        body.description !== undefined ? String(body.description) : null,
        body.isActive !== undefined ? (body.isActive ? 1 : 0) : null,
        id,
        user.restaurantId
      );
    emitRealtimeEvent({ type: "menu.updated", restaurantId: user.restaurantId, payload: { categoryId: id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
