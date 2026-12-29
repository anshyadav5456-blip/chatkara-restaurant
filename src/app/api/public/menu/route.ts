import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const restaurantIdParam = req.nextUrl.searchParams.get("restaurantId");
  const branchIdParam = req.nextUrl.searchParams.get("branchId");
  const restaurantSlug = req.nextUrl.searchParams.get("slug") || "chatkara";

  const restaurant = (
    restaurantIdParam
      ? db.prepare(`SELECT id, slug, name, tagline, phone, email, gstin, currency, status FROM restaurants WHERE id = ?`).get(restaurantIdParam)
      : db.prepare(`SELECT id, slug, name, tagline, phone, email, gstin, currency, status FROM restaurants WHERE slug = ?`).get(restaurantSlug)
  ) as { id: string; slug: string; name: string; status: string } & Record<string, unknown> | undefined;

  if (!restaurant || restaurant.status === "SUSPENDED") {
    return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
  }

  const branches = db
    .prepare(`SELECT id, code, name, city, address, phone, opening_hours, is_flagship FROM branches WHERE restaurant_id = ? AND is_active = 1 ORDER BY is_flagship DESC, created_at ASC`)
    .all(restaurant.id) as { id: string }[];

  const branchId =
    branchIdParam && branches.some((b) => b.id === branchIdParam)
      ? branchIdParam
      : branches[0]?.id ?? null;

  const settings = db
    .prepare(`SELECT tax_rate_percent, service_charge_percent, delivery_fee, free_delivery_above, packaging_fee, demo_payments_enabled, upi_id, upi_qr_image_url, payment_qr_note, opening_hours FROM restaurant_settings WHERE restaurant_id = ?`)
    .get(restaurant.id);

  const categories = db
    .prepare(`SELECT id, name, slug, description, sort_order FROM menu_categories WHERE restaurant_id = ? AND is_active = 1 ORDER BY sort_order ASC, name ASC`)
    .all(restaurant.id);

  const rawItems = db
    .prepare(
      `SELECT
         m.id, m.category_id, m.name, m.slug, m.description, m.image_url,
         COALESCE(o.price_override, m.base_price) AS price,
         m.is_veg, m.spice_level, m.prep_time_min, m.allergens, m.ingredients_info,
         m.is_featured,
         COALESCE(o.is_available, m.is_available) AS is_available,
         COALESCE(o.is_sold_out, m.is_sold_out) AS is_sold_out
       FROM menu_items m
       LEFT JOIN branch_menu_overrides o ON o.menu_item_id = m.id AND o.branch_id = ?
       WHERE m.restaurant_id = ? AND m.is_archived = 0 AND COALESCE(o.is_available, m.is_available) = 1
       ORDER BY m.sort_order ASC, m.name ASC`
    )
    .all(branchId, restaurant.id) as { id: string }[];

  const variantsByItem = new Map<string, unknown[]>();
  const addonsByItem = new Map<string, unknown[]>();
  const itemIds = rawItems.map((i) => i.id);
  if (itemIds.length > 0) {
    const placeholders = itemIds.map(() => "?").join(",");
    const vars = db
      .prepare(`SELECT id, menu_item_id, name, price_delta, is_default FROM menu_variants WHERE menu_item_id IN (${placeholders}) ORDER BY sort_order ASC`)
      .all(...itemIds) as { menu_item_id: string }[];
    for (const v of vars) {
      const list = variantsByItem.get(v.menu_item_id) ?? [];
      list.push(v);
      variantsByItem.set(v.menu_item_id, list);
    }
    const adds = db
      .prepare(`SELECT id, menu_item_id, name, price FROM menu_addons WHERE menu_item_id IN (${placeholders}) AND is_available = 1`)
      .all(...itemIds) as { menu_item_id: string }[];
    for (const a of adds) {
      const list = addonsByItem.get(a.menu_item_id) ?? [];
      list.push(a);
      addonsByItem.set(a.menu_item_id, list);
    }
  }

  const items = rawItems.map((i) => ({
    ...i,
    variants: variantsByItem.get(i.id) ?? [],
    addons: addonsByItem.get(i.id) ?? [],
  }));

  return NextResponse.json({
    restaurant,
    branches,
    activeBranchId: branchId,
    settings,
    categories,
    items,
    razorpayLive: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
  });
}
