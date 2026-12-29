import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser, resolveScopedBranchId } from "@/lib/auth/rbac";
import { generateId, roundMoney } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("inventory:view");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), false);
    const db = getDb();

    const ingredients = db
      .prepare(
        `SELECT i.*, s.name AS supplier_name, b.name AS branch_name,
                ROUND(i.current_stock * i.unit_cost, 2) AS stock_value,
                CASE WHEN i.current_stock <= i.min_stock THEN 1 ELSE 0 END AS is_low
         FROM ingredients i
         JOIN branches b ON b.id = i.branch_id
         LEFT JOIN suppliers s ON s.id = i.supplier_id
         WHERE i.restaurant_id = ? ${branchId ? "AND i.branch_id = ?" : ""}
         ORDER BY is_low DESC, i.name ASC`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId])) as { stock_value: number; is_low: number }[];

    const suppliers = db.prepare(`SELECT * FROM suppliers WHERE restaurant_id = ? ORDER BY name ASC`).all(user.restaurantId);
    const recipes = db
      .prepare(
        `SELECT r.*, m.name AS menu_item_name
         FROM recipes r JOIN menu_items m ON m.id = r.menu_item_id
         WHERE r.restaurant_id = ? ORDER BY m.name ASC`
      )
      .all(user.restaurantId);
    const transactions = db
      .prepare(
        `SELECT t.*, i.name AS ingredient_name, i.unit, u.full_name AS actor_name
         FROM inventory_transactions t
         JOIN ingredients i ON i.id = t.ingredient_id
         LEFT JOIN users u ON u.id = t.created_by
         WHERE t.restaurant_id = ? ${branchId ? "AND t.branch_id = ?" : ""}
         ORDER BY t.created_at DESC LIMIT 60`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    const totalValuation = roundMoney(ingredients.reduce((s, x) => s + Number(x.stock_value || 0), 0));
    const lowStockCount = ingredients.filter((x) => x.is_low === 1).length;

    return NextResponse.json({ ingredients, suppliers, recipes, transactions, totalValuation, lowStockCount, branchId });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("inventory:manage");
    const body = await req.json();
    const branchId = resolveScopedBranchId(user, body.branchId, false);
    if (!branchId) return NextResponse.json({ error: "Branch required" }, { status: 400 });

    const name = String(body.name || "").trim();
    const unit = String(body.unit || "kg");
    if (!name || !["kg", "g", "l", "ml", "pcs", "pack", "bottle"].includes(unit)) {
      return NextResponse.json({ error: "Valid ingredient name and unit required" }, { status: 400 });
    }
    const currentStock = Math.max(0, Number(body.currentStock || 0));
    const minStock = Math.max(0, Number(body.minStock || 0));
    const unitCost = Math.max(0, Number(body.unitCost || 0));

    const db = getDb();
    const id = generateId("ing");
    db.prepare(
      `INSERT INTO ingredients (id, restaurant_id, branch_id, supplier_id, name, sku, unit, current_stock, min_stock, unit_cost, last_restocked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    ).run(id, user.restaurantId, branchId, body.supplierId || null, name, body.sku || null, unit, currentStock, minStock, unitCost);

    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
