import type Database from "better-sqlite3";
import { emitRealtimeEvent } from "@/lib/realtime/bus";
import { generateId, roundMoney } from "@/lib/utils";
import { createNotification } from "./audit";

/**
 * Atomically deducts recipe ingredients for a qualifying paid/completed order.
 * Idempotent: checks `orders.inventory_deducted` and per-ingredient idempotency keys.
 * Prevents negative stock by clamping at 0 and emitting a low-stock alert when needed.
 */
export function deductInventoryForOrder(
  db: Database.Database,
  orderId: string,
  actorUserId?: string | null
): { deductedCount: number; skipped: boolean } {
  const order = db
    .prepare(
      `SELECT id, order_number, restaurant_id, branch_id, inventory_deducted
       FROM orders WHERE id = ?`
    )
    .get(orderId) as
    | {
        id: string;
        order_number: string;
        restaurant_id: string;
        branch_id: string;
        inventory_deducted: number;
      }
    | undefined;

  if (!order || order.inventory_deducted === 1) {
    return { deductedCount: 0, skipped: true };
  }

  const items = db
    .prepare(`SELECT menu_item_id, quantity FROM order_items WHERE order_id = ? AND menu_item_id IS NOT NULL`)
    .all(orderId) as { menu_item_id: string; quantity: number }[];

  const usageByIngredient = new Map<string, number>();
  for (const item of items) {
    const recipeRows = db
      .prepare(`SELECT ingredient_name, quantity_per_unit FROM recipes WHERE menu_item_id = ? AND restaurant_id = ?`)
      .all(item.menu_item_id, order.restaurant_id) as { ingredient_name: string; quantity_per_unit: number }[];
    for (const r of recipeRows) {
      const prev = usageByIngredient.get(r.ingredient_name) ?? 0;
      usageByIngredient.set(r.ingredient_name, prev + r.quantity_per_unit * item.quantity);
    }
  }

  let deductedCount = 0;
  for (const [ingName, totalQty] of usageByIngredient.entries()) {
    const ing = db
      .prepare(
        `SELECT id, name, current_stock, min_stock, unit_cost, unit
         FROM ingredients WHERE branch_id = ? AND restaurant_id = ? AND name = ?`
      )
      .get(order.branch_id, order.restaurant_id, ingName) as
      | {
          id: string;
          name: string;
          current_stock: number;
          min_stock: number;
          unit_cost: number;
          unit: string;
        }
      | undefined;

    if (!ing) continue;
    const idempKey = `order-deduct:${order.id}:${ing.id}`;
    const existing = db
      .prepare(`SELECT id FROM inventory_transactions WHERE idempotency_key = ?`)
      .get(idempKey);
    if (existing) continue;

    const delta = roundMoney(totalQty);
    const actualDeduct = Math.min(ing.current_stock, delta);
    const newStock = Math.max(0, roundMoney(ing.current_stock - actualDeduct));

    db.prepare(
      `UPDATE ingredients SET current_stock = ?, updated_at = datetime('now') WHERE id = ? AND current_stock >= 0`
    ).run(newStock, ing.id);

    db.prepare(
      `INSERT INTO inventory_transactions
       (id, restaurant_id, branch_id, ingredient_id, order_id, txn_type, quantity_change, previous_stock, new_stock, unit_cost, total_cost, idempotency_key, notes, created_by)
       VALUES (?, ?, ?, ?, ?, 'ORDER_DEDUCTION', ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      generateId("itx"),
      order.restaurant_id,
      order.branch_id,
      ing.id,
      order.id,
      -actualDeduct,
      ing.current_stock,
      newStock,
      ing.unit_cost,
      roundMoney(actualDeduct * ing.unit_cost),
      idempKey,
      `Auto-deducted for order ${order.order_number}${actualDeduct < delta ? ` (clamped from ${delta} to avoid negative stock)` : ""}`,
      actorUserId ?? null
    );
    deductedCount += 1;

    if (newStock <= ing.min_stock) {
      createNotification(db, {
        restaurantId: order.restaurant_id,
        branchId: order.branch_id,
        targetRole: "MANAGER",
        category: "INVENTORY",
        title: `Low Stock: ${ing.name}`,
        message: `${newStock} ${ing.unit} remaining (minimum ${ing.min_stock} ${ing.unit}).`,
        severity: newStock === 0 ? "ERROR" : "WARNING",
        linkUrl: "/dashboard/inventory",
      });
      emitRealtimeEvent({
        type: "inventory.low_stock",
        restaurantId: order.restaurant_id,
        branchId: order.branch_id,
        payload: { ingredientId: ing.id, name: ing.name, currentStock: newStock, minStock: ing.min_stock },
      });
    }
  }

  db.prepare(`UPDATE orders SET inventory_deducted = 1, updated_at = datetime('now') WHERE id = ?`).run(order.id);
  return { deductedCount, skipped: false };
}

export function adjustIngredientStock(
  db: Database.Database,
  params: {
    restaurantId: string;
    branchId: string;
    ingredientId: string;
    txnType: "PURCHASE" | "ADJUSTMENT" | "WASTAGE" | "RETURN";
    quantityChange: number;
    unitCost?: number;
    notes?: string;
    idempotencyKey?: string;
    userId?: string | null;
  }
) {
  if (params.idempotencyKey) {
    const dup = db
      .prepare(`SELECT * FROM inventory_transactions WHERE idempotency_key = ?`)
      .get(params.idempotencyKey);
    if (dup) return { duplicate: true, transaction: dup };
  }

  const ing = db
    .prepare(`SELECT * FROM ingredients WHERE id = ? AND restaurant_id = ? AND branch_id = ?`)
    .get(params.ingredientId, params.restaurantId, params.branchId) as
    | {
        id: string;
        name: string;
        current_stock: number;
        min_stock: number;
        unit_cost: number;
        unit: string;
      }
    | undefined;
  if (!ing) throw new Error("Ingredient not found for this branch");

  const effectiveDelta =
    params.txnType === "WASTAGE"
      ? -Math.abs(params.quantityChange)
      : params.txnType === "PURCHASE"
      ? Math.abs(params.quantityChange)
      : params.quantityChange;

  const newStock = roundMoney(ing.current_stock + effectiveDelta);
  if (newStock < 0) {
    throw new Error(
      `Insufficient stock for ${ing.name}. Available: ${ing.current_stock} ${ing.unit}, requested deduction: ${Math.abs(effectiveDelta)} ${ing.unit}`
    );
  }

  const unitCost = params.unitCost !== undefined ? params.unitCost : ing.unit_cost;
  db.prepare(
    `UPDATE ingredients
     SET current_stock = ?, unit_cost = ?, last_restocked_at = CASE WHEN ? = 'PURCHASE' THEN datetime('now') ELSE last_restocked_at END, updated_at = datetime('now')
     WHERE id = ?`
  ).run(newStock, unitCost, params.txnType, ing.id);

  const txnId = generateId("itx");
  db.prepare(
    `INSERT INTO inventory_transactions
     (id, restaurant_id, branch_id, ingredient_id, txn_type, quantity_change, previous_stock, new_stock, unit_cost, total_cost, idempotency_key, notes, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    txnId,
    params.restaurantId,
    params.branchId,
    ing.id,
    params.txnType,
    roundMoney(effectiveDelta),
    ing.current_stock,
    newStock,
    unitCost,
    roundMoney(Math.abs(effectiveDelta) * unitCost),
    params.idempotencyKey ?? null,
    params.notes ?? null,
    params.userId ?? null
  );

  if (params.txnType === "PURCHASE") {
    db.prepare(
      `INSERT INTO expenses (id, restaurant_id, branch_id, category, title, amount, expense_date, payment_method, notes, created_by)
       VALUES (?, ?, ?, 'INGREDIENT_PURCHASES', ?, ?, date('now'), 'BANK_TRANSFER', ?, ?)`
    ).run(
      generateId("exp"),
      params.restaurantId,
      params.branchId,
      `Stock purchase: ${ing.name} (+${Math.abs(effectiveDelta)} ${ing.unit})`,
      roundMoney(Math.abs(effectiveDelta) * unitCost),
      params.notes ?? "Auto-recorded from inventory purchase",
      params.userId ?? null
    );
  }

  if (newStock <= ing.min_stock) {
    createNotification(db, {
      restaurantId: params.restaurantId,
      branchId: params.branchId,
      targetRole: "MANAGER",
      category: "INVENTORY",
      title: `Low Stock: ${ing.name}`,
      message: `${newStock} ${ing.unit} remaining (minimum ${ing.min_stock} ${ing.unit}).`,
      severity: "WARNING",
      linkUrl: "/dashboard/inventory",
    });
  }

  return {
    duplicate: false,
    ingredientId: ing.id,
    previousStock: ing.current_stock,
    newStock,
    txnId,
  };
}
