import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { handleApiError, requireTenantUser, resolveScopedBranchId } from "@/lib/auth/rbac";
import { menuItemSchema } from "@/lib/validators/schemas";
import { generateId, isValidImageUrl, slugify } from "@/lib/utils";
import { emitRealtimeEvent } from "@/lib/realtime/bus";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("menu:view");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), false);
    const db = getDb();

    const categories = db
      .prepare(`SELECT * FROM menu_categories WHERE restaurant_id = ? ORDER BY sort_order ASC, name ASC`)
      .all(user.restaurantId);

    const rawItems = db
      .prepare(
        `SELECT m.*, c.name AS category_name,
                o.price_override, o.is_available AS branch_available, o.is_sold_out AS branch_sold_out
         FROM menu_items m
         JOIN menu_categories c ON c.id = m.category_id
         LEFT JOIN branch_menu_overrides o ON o.menu_item_id = m.id AND o.branch_id = ?
         WHERE m.restaurant_id = ?
         ORDER BY c.sort_order ASC, m.sort_order ASC, m.name ASC`
      )
      .all(branchId, user.restaurantId) as { id: string }[];

    const vars = db.prepare(`SELECT mv.* FROM menu_variants mv JOIN menu_items m ON m.id = mv.menu_item_id WHERE m.restaurant_id = ?`).all(user.restaurantId) as { menu_item_id: string }[];
    const adds = db.prepare(`SELECT ma.* FROM menu_addons ma JOIN menu_items m ON m.id = ma.menu_item_id WHERE m.restaurant_id = ?`).all(user.restaurantId) as { menu_item_id: string }[];
    const recipes = db.prepare(`SELECT * FROM recipes WHERE restaurant_id = ?`).all(user.restaurantId) as { menu_item_id: string }[];

    const items = rawItems.map((it) => ({
      ...it,
      variants: vars.filter((v) => v.menu_item_id === it.id),
      addons: adds.filter((a) => a.menu_item_id === it.id),
      recipes: recipes.filter((r) => r.menu_item_id === it.id),
    }));

    return NextResponse.json({ categories, items, branchId });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("menu:manage");
    const body = await req.json();
    const parsed = menuItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid menu item" }, { status: 400 });
    }
    const d = parsed.data;
    if (d.imageUrl && !isValidImageUrl(d.imageUrl)) {
      return NextResponse.json({ error: "Invalid image URL" }, { status: 400 });
    }

    const db = getDb();
    const limitRow = db
      .prepare(
        `SELECT p.max_menu_items, (SELECT COUNT(*) FROM menu_items WHERE restaurant_id = ?) AS used
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.restaurant_id = ?`
      )
      .get(user.restaurantId, user.restaurantId) as { max_menu_items: number; used: number } | undefined;
    if (limitRow && limitRow.used >= limitRow.max_menu_items) {
      return NextResponse.json({ error: `Plan menu limit reached (${limitRow.max_menu_items}).` }, { status: 403 });
    }

    const id = withTransaction((tx) => {
      const cat = tx.prepare(`SELECT id FROM menu_categories WHERE id = ? AND restaurant_id = ?`).get(d.categoryId, user.restaurantId);
      if (!cat) throw new Error("Category not found");

      const itemId = generateId("itm");
      const baseSlug = slugify(d.name);
      const exists = tx.prepare(`SELECT id FROM menu_items WHERE restaurant_id = ? AND slug = ?`).get(user.restaurantId, baseSlug);
      const slug = exists ? `${baseSlug}-${itemId.slice(-4)}` : baseSlug;

      tx.prepare(
        `INSERT INTO menu_items (id, restaurant_id, category_id, name, slug, description, image_url, base_price, cost_price, is_veg, spice_level, prep_time_min, allergens, ingredients_info, is_featured, is_available, is_sold_out)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        itemId, user.restaurantId, d.categoryId, d.name.trim(), slug, d.description, d.imageUrl || "/images/menu/butter-chicken.jpg",
        d.basePrice, d.costPrice, d.isVeg ? 1 : 0, d.spiceLevel, d.prepTimeMin, d.allergens, d.ingredientsInfo,
        d.isFeatured ? 1 : 0, d.isAvailable ? 1 : 0, d.isSoldOut ? 1 : 0
      );

      d.variants?.forEach((v, i) => {
        tx.prepare(`INSERT INTO menu_variants (id, menu_item_id, name, price_delta, is_default, sort_order) VALUES (?, ?, ?, ?, ?, ?)`).run(
          generateId("var"), itemId, v.name, v.priceDelta, v.isDefault ? 1 : 0, i
        );
      });
      d.addons?.forEach((a) => {
        tx.prepare(`INSERT INTO menu_addons (id, menu_item_id, name, price) VALUES (?, ?, ?, ?)`).run(
          generateId("add"), itemId, a.name, a.price
        );
      });
      return itemId;
    });

    emitRealtimeEvent({ type: "menu.updated", restaurantId: user.restaurantId, payload: { itemId: id } });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
