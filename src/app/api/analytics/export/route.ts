import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  handleApiError,
  requireTenantUser,
  resolveScopedBranchId,
} from "@/lib/auth/rbac";
import { resolveDateRange } from "@/lib/services/analytics";
import { toCsv } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("analytics:export");
    const type = req.nextUrl.searchParams.get("type") || "orders";
    const preset = req.nextUrl.searchParams.get("preset") || "30d";
    const from = req.nextUrl.searchParams.get("from");
    const to = req.nextUrl.searchParams.get("to");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), true);
    const range = resolveDateRange(preset, from, to);
    const db = getDb();
    const brClause = branchId ? "AND branch_id = ?" : "";
    const brArgs = branchId ? [branchId] : [];

    let csv = "";
    let filename = `chatkara-${type}-${range.startDate}.csv`;

    if (type === "orders") {
      const rows = db
        .prepare(
          `SELECT o.order_number, o.created_at, b.name AS branch, o.order_type, t.table_number,
                  o.customer_name, o.subtotal, o.discount_amount, o.tax_amount, o.delivery_fee,
                  o.total_amount, o.cogs_amount, o.payment_method, o.payment_status, o.status
           FROM orders o
           JOIN branches b ON b.id = o.branch_id
           LEFT JOIN restaurant_tables t ON t.id = o.table_id
           WHERE o.restaurant_id = ? ${branchId ? "AND o.branch_id = ?" : ""}
             AND datetime(o.created_at) >= datetime(?) AND datetime(o.created_at) <= datetime(?)
           ORDER BY datetime(o.created_at) DESC`
        )
        .all(user.restaurantId, ...brArgs, range.startIso, range.endIso) as Record<string, unknown>[];
      csv = toCsv(
        ["Order Number", "Timestamp", "Branch", "Type", "Table", "Customer", "Subtotal", "Discount", "Tax", "Delivery Fee", "Total", "COGS", "Payment Method", "Payment Status", "Status"],
        rows.map((r) => [r.order_number, r.created_at, r.branch, r.order_type, r.table_number || "", r.customer_name || "", r.subtotal, r.discount_amount, r.tax_amount, r.delivery_fee, r.total_amount, r.cogs_amount, r.payment_method, r.payment_status, r.status])
      );
    } else if (type === "expenses") {
      const rows = db
        .prepare(
          `SELECT expense_date, category, title, vendor, payment_method, amount, notes
           FROM expenses WHERE restaurant_id = ? ${brClause} AND expense_date >= ? AND expense_date <= ? ORDER BY expense_date DESC`
        )
        .all(user.restaurantId, ...brArgs, range.startDate, range.endDate) as Record<string, unknown>[];
      csv = toCsv(
        ["Date", "Category", "Title", "Vendor", "Payment Method", "Amount", "Notes"],
        rows.map((r) => [r.expense_date, r.category, r.title, r.vendor || "", r.payment_method, r.amount, r.notes || ""])
      );
    } else if (type === "inventory") {
      const rows = db
        .prepare(
          `SELECT i.sku, i.name, b.name AS branch, i.unit, i.current_stock, i.min_stock, i.unit_cost,
                  ROUND(i.current_stock * i.unit_cost, 2) AS valuation, s.name AS supplier
           FROM ingredients i
           JOIN branches b ON b.id = i.branch_id
           LEFT JOIN suppliers s ON s.id = i.supplier_id
           WHERE i.restaurant_id = ? ${branchId ? "AND i.branch_id = ?" : ""} ORDER BY i.name ASC`
        )
        .all(user.restaurantId, ...brArgs) as Record<string, unknown>[];
      csv = toCsv(
        ["SKU", "Ingredient", "Branch", "Unit", "Current Stock", "Min Stock", "Unit Cost", "Valuation (INR)", "Supplier"],
        rows.map((r) => [r.sku || "", r.name, r.branch, r.unit, r.current_stock, r.min_stock, r.unit_cost, r.valuation, r.supplier || ""])
      );
    } else if (type === "customers") {
      const rows = db
        .prepare(
          `SELECT c.name, c.phone, c.email, c.total_orders, c.total_spent, l.points_balance, l.tier, c.last_visit_at
           FROM customers c LEFT JOIN loyalty_accounts l ON l.customer_id = c.id
           WHERE c.restaurant_id = ? ORDER BY c.total_spent DESC`
        )
        .all(user.restaurantId) as Record<string, unknown>[];
      csv = toCsv(
        ["Name", "Phone", "Email", "Orders", "Total Spent (INR)", "Loyalty Points", "Tier", "Last Visit"],
        rows.map((r) => [r.name, r.phone, r.email || "", r.total_orders, r.total_spent, r.points_balance ?? 0, r.tier ?? "REGULAR", r.last_visit_at || ""])
      );
    } else {
      const rows = db
        .prepare(
          `SELECT oi.item_name, SUM(oi.quantity) AS qty, ROUND(SUM(oi.line_total), 2) AS revenue,
                  ROUND(SUM(oi.line_total - oi.unit_cost * oi.quantity), 2) AS gross_profit
           FROM order_items oi JOIN orders o ON o.id = oi.order_id
           WHERE o.restaurant_id = ? ${branchId ? "AND o.branch_id = ?" : ""} AND o.status != 'CANCELLED' AND datetime(o.created_at) >= datetime(?) AND datetime(o.created_at) <= datetime(?)
           GROUP BY oi.item_name ORDER BY revenue DESC`
        )
        .all(user.restaurantId, ...brArgs, range.startIso, range.endIso) as Record<string, unknown>[];
      csv = toCsv(
        ["Menu Item", "Qty Sold", "Revenue (INR)", "Gross Profit (INR)"],
        rows.map((r) => [r.item_name, r.qty, r.revenue, r.gross_profit])
      );
      filename = `chatkara-products-${range.startDate}.csv`;
    }

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
