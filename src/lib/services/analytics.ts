import type Database from "better-sqlite3";
import { roundMoney } from "@/lib/utils";

export type DatePreset =
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "this_month"
  | "last_month"
  | "custom";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toIstDateString(date: Date): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function istDayStartIso(ymd: string): string {
  return new Date(`${ymd}T00:00:00.000+05:30`).toISOString();
}

function istDayEndIso(ymd: string): string {
  return new Date(`${ymd}T23:59:59.999+05:30`).toISOString();
}

function shiftYmd(ymd: string, deltaDays: number): string {
  const d = new Date(`${ymd}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function resolveDateRange(
  preset: string | null,
  from?: string | null,
  to?: string | null
): { startIso: string; endIso: string; startDate: string; endDate: string; label: string; timezone: string } {
  const todayIst = toIstDateString(new Date());
  let startDate = todayIst;
  let endDate = todayIst;
  let label = "Today (IST)";

  switch (preset) {
    case "today": {
      startDate = todayIst;
      endDate = todayIst;
      label = "Today (IST)";
      break;
    }
    case "yesterday": {
      startDate = shiftYmd(todayIst, -1);
      endDate = startDate;
      label = "Yesterday (IST)";
      break;
    }
    case "7d": {
      startDate = shiftYmd(todayIst, -6);
      label = "Last 7 Days (IST)";
      break;
    }
    case "this_month": {
      startDate = `${todayIst.slice(0, 7)}-01`;
      label = "This Month (IST)";
      break;
    }
    case "last_month": {
      const [y, m] = todayIst.split("-").map(Number);
      const prevYear = m === 1 ? y - 1 : y;
      const prevMonth = m === 1 ? 12 : m - 1;
      const pmStr = String(prevMonth).padStart(2, "0");
      const lastDay = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
      startDate = `${prevYear}-${pmStr}-01`;
      endDate = `${prevYear}-${pmStr}-${String(lastDay).padStart(2, "0")}`;
      label = "Previous Month (IST)";
      break;
    }
    case "custom": {
      if (from && to) {
        startDate = from;
        endDate = to;
        label = `${from} to ${to} (IST)`;
        break;
      }
      // fallthrough to 30d
    }
    case "30d":
    default: {
      startDate = shiftYmd(todayIst, -29);
      label = "Last 30 Days (IST)";
      break;
    }
  }

  return {
    startIso: istDayStartIso(startDate),
    endIso: istDayEndIso(endDate),
    startDate,
    endDate,
    label,
    timezone: "Asia/Kolkata",
  };
}

export function getAnalyticsReport(
  db: Database.Database,
  restaurantId: string,
  branchId: string | null,
  preset: string | null,
  from?: string | null,
  to?: string | null
) {
  const range = resolveDateRange(preset, from, to);
  const brClause = branchId ? "AND branch_id = ?" : "";
  const brArgs = branchId ? [branchId] : [];
  const todayIst = toIstDateString(new Date());

  // Strict accounting: only PAID orders count as collected revenue / sales.
  const orderAgg = db
    .prepare(
      `SELECT
         COUNT(*) AS total_orders,
         SUM(CASE WHEN status IN ('NEW','ACCEPTED','PREPARING','READY','COLLECTED','OUT_FOR_DELIVERY') THEN 1 ELSE 0 END) AS pending_orders,
         SUM(CASE WHEN status = 'PREPARING' THEN 1 ELSE 0 END) AS preparing_orders,
         SUM(CASE WHEN status = 'READY' THEN 1 ELSE 0 END) AS ready_orders,
         SUM(CASE WHEN status = 'COLLECTED' THEN 1 ELSE 0 END) AS collected_orders,
         SUM(CASE WHEN status IN ('COMPLETED','SERVED','DELIVERED') THEN 1 ELSE 0 END) AS completed_orders,
         SUM(CASE WHEN status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelled_orders,
         SUM(CASE WHEN payment_status = 'PENDING' AND status != 'CANCELLED' THEN 1 ELSE 0 END) AS pending_payments_count,
         SUM(CASE WHEN payment_status = 'PENDING' AND status != 'CANCELLED' THEN total_amount ELSE 0 END) AS pending_payments_amount,
         SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN subtotal ELSE 0 END) AS gross_revenue,
         SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN discount_amount ELSE 0 END) AS total_discounts,
         SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN total_amount ELSE 0 END) AS collected_sales,
         SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN cogs_amount ELSE 0 END) AS cogs,
         SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN tax_amount ELSE 0 END) AS tax_collected
       FROM orders
       WHERE restaurant_id = ? ${brClause} AND datetime(created_at) >= datetime(?) AND datetime(created_at) <= datetime(?)`
    )
    .get(restaurantId, ...brArgs, range.startIso, range.endIso) as Record<string, number | null>;

  const refundsRow = db
    .prepare(
      `SELECT COALESCE(SUM(refund_amount), 0) AS total_refunds
       FROM payments WHERE restaurant_id = ? ${brClause} AND status = 'REFUNDED' AND datetime(refunded_at) >= datetime(?) AND datetime(refunded_at) <= datetime(?)`
    )
    .get(restaurantId, ...brArgs, range.startIso, range.endIso) as { total_refunds: number };

  const expenseRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS op_expenses
       FROM expenses WHERE restaurant_id = ? ${brClause} AND expense_date >= ? AND expense_date <= ?`
    )
    .get(restaurantId, ...brArgs, range.startDate, range.endDate) as { op_expenses: number };

  // Today specific KPIs (strictly Asia/Kolkata day boundary)
  const todayStartIso = istDayStartIso(todayIst);
  const todayEndIso = istDayEndIso(todayIst);
  const todayRow = db
    .prepare(
      `SELECT
         COUNT(*) AS today_orders,
         COALESCE(SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN total_amount ELSE 0 END), 0) AS today_revenue
       FROM orders
       WHERE restaurant_id = ? ${brClause} AND datetime(created_at) >= datetime(?) AND datetime(created_at) <= datetime(?)`
    )
    .get(restaurantId, ...brArgs, todayStartIso, todayEndIso) as { today_orders: number; today_revenue: number };

  const reservationsRow = db
    .prepare(
      `SELECT COUNT(*) AS active_reservations FROM reservations
       WHERE restaurant_id = ? ${brClause} AND status IN ('PENDING','CONFIRMED','SEATED') AND reservation_date >= ?`
    )
    .get(restaurantId, ...brArgs, todayIst) as { active_reservations: number };

  const lowStockRow = db
    .prepare(
      `SELECT COUNT(*) AS low_stock_items FROM ingredients
       WHERE restaurant_id = ? ${brClause} AND current_stock <= min_stock`
    )
    .get(restaurantId, ...brArgs) as { low_stock_items: number };

  const grossRevenue = roundMoney(orderAgg.gross_revenue ?? 0);
  const totalDiscounts = roundMoney(orderAgg.total_discounts ?? 0);
  const totalRefunds = roundMoney(refundsRow.total_refunds ?? 0);
  const collectedSales = roundMoney(orderAgg.collected_sales ?? 0);
  const netSales = roundMoney(Math.max(0, grossRevenue - totalDiscounts - totalRefunds));
  const cogs = roundMoney(orderAgg.cogs ?? 0);
  const grossProfit = roundMoney(netSales - cogs);
  const operatingExpenses = roundMoney(expenseRow.op_expenses ?? 0);
  const estimatedNetProfit = roundMoney(grossProfit - operatingExpenses);
  const paidOrdersCount = db
    .prepare(
      `SELECT COUNT(*) AS c FROM orders WHERE restaurant_id = ? ${brClause} AND payment_status = 'PAID' AND status != 'CANCELLED' AND datetime(created_at) >= datetime(?) AND datetime(created_at) <= datetime(?)`
    )
    .get(restaurantId, ...brArgs, range.startIso, range.endIso) as { c: number };
  const avgOrderValue = paidOrdersCount.c > 0 ? roundMoney(collectedSales / paidOrdersCount.c) : 0;

  // Daily Revenue Trend bucketed in IST (+330 minutes)
  const dailyRows = db
    .prepare(
      `SELECT
         date(created_at, '+330 minutes') AS day,
         COUNT(*) AS orders,
         ROUND(SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN total_amount ELSE 0 END), 2) AS revenue,
         ROUND(SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN (subtotal - discount_amount - cogs_amount) ELSE 0 END), 2) AS gross_profit
       FROM orders
       WHERE restaurant_id = ? ${brClause} AND datetime(created_at) >= datetime(?) AND datetime(created_at) <= datetime(?)
       GROUP BY day ORDER BY day ASC`
    )
    .all(restaurantId, ...brArgs, range.startIso, range.endIso) as {
    day: string;
    orders: number;
    revenue: number;
    gross_profit: number;
  }[];

  // Hourly Sales in IST (+330 minutes)
  const hourlyRows = db
    .prepare(
      `SELECT
         CAST(strftime('%H', datetime(created_at, '+330 minutes')) AS INTEGER) AS hour,
         COUNT(*) AS orders,
         ROUND(SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN total_amount ELSE 0 END), 2) AS revenue
       FROM orders
       WHERE restaurant_id = ? ${brClause} AND datetime(created_at) >= datetime(?) AND datetime(created_at) <= datetime(?)
       GROUP BY hour ORDER BY hour ASC`
    )
    .all(restaurantId, ...brArgs, range.startIso, range.endIso) as {
    hour: number;
    orders: number;
    revenue: number;
  }[];

  // Payment Breakdown
  const paymentBreakdown = db
    .prepare(
      `SELECT
         payment_method AS method,
         COUNT(*) AS count,
         ROUND(SUM(total_amount), 2) AS amount
       FROM orders
       WHERE restaurant_id = ? ${brClause} AND payment_status = 'PAID' AND status != 'CANCELLED' AND datetime(created_at) >= datetime(?) AND datetime(created_at) <= datetime(?)
       GROUP BY payment_method ORDER BY amount DESC`
    )
    .all(restaurantId, ...brArgs, range.startIso, range.endIso) as {
    method: string;
    count: number;
    amount: number;
  }[];

  // Best & Least Selling Items
  const itemPerf = db
    .prepare(
      `SELECT
         oi.item_name AS name,
         COALESCE(mc.name, 'Uncategorized') AS category,
         SUM(oi.quantity) AS qty_sold,
         ROUND(SUM(oi.line_total), 2) AS revenue,
         ROUND(SUM(oi.line_total - (oi.unit_cost * oi.quantity)), 2) AS profit
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
       LEFT JOIN menu_categories mc ON mc.id = mi.category_id
       WHERE o.restaurant_id = ? ${branchId ? "AND o.branch_id = ?" : ""}
         AND o.status != 'CANCELLED' AND datetime(o.created_at) >= datetime(?) AND datetime(o.created_at) <= datetime(?)
       GROUP BY oi.item_name, mc.name
       ORDER BY qty_sold DESC`
    )
    .all(restaurantId, ...brArgs, range.startIso, range.endIso) as {
    name: string;
    category: string;
    qty_sold: number;
    revenue: number;
    profit: number;
  }[];

  // Category Performance
  const categoryPerf = db
    .prepare(
      `SELECT
         COALESCE(mc.name, 'Other') AS category,
         SUM(oi.quantity) AS qty_sold,
         ROUND(SUM(oi.line_total), 2) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
       LEFT JOIN menu_categories mc ON mc.id = mi.category_id
       WHERE o.restaurant_id = ? ${branchId ? "AND o.branch_id = ?" : ""}
         AND o.status != 'CANCELLED' AND datetime(o.created_at) >= datetime(?) AND datetime(o.created_at) <= datetime(?)
       GROUP BY category ORDER BY revenue DESC`
    )
    .all(restaurantId, ...brArgs, range.startIso, range.endIso) as {
    category: string;
    qty_sold: number;
    revenue: number;
  }[];

  // Table Performance
  const tablePerf = db
    .prepare(
      `SELECT
         t.table_number AS table_number,
         t.label AS label,
         COUNT(o.id) AS orders,
         ROUND(COALESCE(SUM(CASE WHEN o.payment_status = 'PAID' AND o.status != 'CANCELLED' THEN o.total_amount ELSE 0 END), 0), 2) AS revenue
       FROM restaurant_tables t
       LEFT JOIN orders o ON o.table_id = t.id AND datetime(o.created_at) >= datetime(?) AND datetime(o.created_at) <= datetime(?)
       WHERE t.restaurant_id = ? ${branchId ? "AND t.branch_id = ?" : ""}
       GROUP BY t.id ORDER BY revenue DESC LIMIT 12`
    )
    .all(range.startIso, range.endIso, restaurantId, ...brArgs) as {
    table_number: string;
    label: string;
    orders: number;
    revenue: number;
  }[];

  // Order Type Breakdown
  const orderTypePerf = db
    .prepare(
      `SELECT order_type AS type, COUNT(*) AS orders,
              ROUND(SUM(CASE WHEN payment_status = 'PAID' AND status != 'CANCELLED' THEN total_amount ELSE 0 END), 2) AS revenue
       FROM orders WHERE restaurant_id = ? ${brClause} AND datetime(created_at) >= datetime(?) AND datetime(created_at) <= datetime(?)
       GROUP BY order_type`
    )
    .all(restaurantId, ...brArgs, range.startIso, range.endIso) as {
    type: string;
    orders: number;
    revenue: number;
  }[];

  // Expense Category Breakdown
  const expenseBreakdown = db
    .prepare(
      `SELECT category, ROUND(SUM(amount), 2) AS amount
       FROM expenses WHERE restaurant_id = ? ${brClause} AND expense_date >= ? AND expense_date <= ?
       GROUP BY category ORDER BY amount DESC`
    )
    .all(restaurantId, ...brArgs, range.startDate, range.endDate) as {
    category: string;
    amount: number;
  }[];

  // Branch Comparison (Always scoped to tenant!)
  const branchComparison = db
    .prepare(
      `SELECT
         b.id, b.name, b.city, b.code,
         COUNT(DISTINCT o.id) AS orders,
         ROUND(COALESCE(SUM(CASE WHEN o.payment_status = 'PAID' AND o.status != 'CANCELLED' THEN o.total_amount ELSE 0 END), 0), 2) AS revenue,
         ROUND(COALESCE((SELECT SUM(e.amount) FROM expenses e WHERE e.branch_id = b.id AND e.expense_date >= ? AND e.expense_date <= ?), 0), 2) AS expenses
       FROM branches b
       LEFT JOIN orders o ON o.branch_id = b.id AND datetime(o.created_at) >= datetime(?) AND datetime(o.created_at) <= datetime(?)
       WHERE b.restaurant_id = ?
       GROUP BY b.id ORDER BY revenue DESC`
    )
    .all(range.startDate, range.endDate, range.startIso, range.endIso, restaurantId) as {
    id: string;
    name: string;
    city: string;
    code: string;
    orders: number;
    revenue: number;
    expenses: number;
  }[];

  // Recent Orders
  const recentOrders = db
    .prepare(
      `SELECT
         o.id, o.order_number, o.customer_name, o.order_type, o.total_amount,
         o.payment_method, o.payment_status, o.status, o.created_at, o.is_demo,
         t.table_number,
         (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
         b.name AS branch_name
       FROM orders o
       LEFT JOIN restaurant_tables t ON t.id = o.table_id
       JOIN branches b ON b.id = o.branch_id
       WHERE o.restaurant_id = ? ${branchId ? "AND o.branch_id = ?" : ""}
       ORDER BY datetime(o.created_at) DESC LIMIT 12`
    )
    .all(restaurantId, ...brArgs);

  // Live Activity Feed
  const activity = db
    .prepare(
      `SELECT id, category, title, message, severity, created_at
       FROM notifications
       WHERE restaurant_id = ? ${branchId ? "AND (branch_id = ? OR branch_id IS NULL)" : ""}
       ORDER BY datetime(created_at) DESC LIMIT 12`
    )
    .all(restaurantId, ...brArgs);

  return {
    range,
    kpis: {
      todayRevenue: roundMoney(todayRow.today_revenue),
      todayOrders: todayRow.today_orders,
      totalSales: collectedSales,
      grossRevenue,
      totalDiscounts,
      totalRefunds,
      netSales,
      cogs,
      grossProfit,
      operatingExpenses,
      estimatedNetProfit,
      taxCollected: roundMoney(orderAgg.tax_collected ?? 0),
      avgOrderValue,
      totalOrders: orderAgg.total_orders ?? 0,
      pendingOrders: orderAgg.pending_orders ?? 0,
      preparingOrders: orderAgg.preparing_orders ?? 0,
      readyOrders: orderAgg.ready_orders ?? 0,
      collectedOrders: orderAgg.collected_orders ?? 0,
      completedOrders: orderAgg.completed_orders ?? 0,
      servedOrders: orderAgg.completed_orders ?? 0,
      cancelledOrders: orderAgg.cancelled_orders ?? 0,
      pendingPaymentsCount: orderAgg.pending_payments_count ?? 0,
      pendingPaymentsAmount: roundMoney(orderAgg.pending_payments_amount ?? 0),
      activeReservations: reservationsRow.active_reservations,
      lowStockItems: lowStockRow.low_stock_items,
    },
    charts: {
      dailyRevenue: dailyRows,
      hourlySales: hourlyRows,
      paymentBreakdown,
      bestSelling: itemPerf.slice(0, 8),
      leastSelling: [...itemPerf].reverse().slice(0, 5),
      categoryPerformance: categoryPerf,
      tablePerformance: tablePerf,
      orderTypes: orderTypePerf,
      expenseBreakdown,
      branchComparison,
    },
    recentOrders,
    activity,
  };
}
