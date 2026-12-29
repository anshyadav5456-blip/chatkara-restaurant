import type Database from "better-sqlite3";
import { getAnalyticsReport } from "./analytics";
import { formatINR, roundMoney } from "@/lib/utils";

export interface BusinessInsight {
  id: string;
  category: "MENU" | "INVENTORY" | "TIMING" | "REVENUE" | "CUSTOMER" | "BRANCH";
  priority: "HIGH" | "MEDIUM" | "LOW";
  title: string;
  summary: string;
  evidence: string;
  recommendation: string;
}

/**
 * Deterministic AI Business Intelligence Engine backed 100% by real DB records.
 * Clearly marks its analysis mode (Rule-Based Analytics vs External LLM if configured).
 */
export function generateBusinessInsights(
  db: Database.Database,
  restaurantId: string,
  branchId: string | null
) {
  const report = getAnalyticsReport(db, restaurantId, branchId, "30d");
  const insights: BusinessInsight[] = [];

  // 1. Star Performer Dish
  const top = report.charts.bestSelling[0];
  if (top) {
    const marginPct = top.revenue > 0 ? roundMoney((top.profit / top.revenue) * 100) : 0;
    insights.push({
      id: "ins_top_item",
      category: "MENU",
      priority: "HIGH",
      title: `Top Revenue Driver: ${top.name}`,
      summary: `${top.name} leads sales with ${top.qty_sold} units sold in the last 30 days.`,
      evidence: `Generated ${formatINR(top.revenue)} revenue at ${marginPct}% gross margin (${formatINR(top.profit)} profit).`,
      recommendation: `Feature ${top.name} at the top of the QR menu hero section and create a beverage pairing combo to increase average order value.`,
    });
  }

  // 2. Slow-Moving Product Detection
  const slow = report.charts.leastSelling[0];
  if (slow && top && slow.name !== top.name) {
    insights.push({
      id: "ins_slow_item",
      category: "MENU",
      priority: "MEDIUM",
      title: `Slow-Moving Menu Item: ${slow.name}`,
      summary: `Only ${slow.qty_sold} unit(s) sold over the last 30 days.`,
      evidence: `Contributed ${formatINR(slow.revenue)} (${slow.category}) compared to ${top.qty_sold} units for ${top.name}.`,
      recommendation: `Test a limited-time chef special tag, bundle it with high-volume dishes, or review pricing and plating appeal.`,
    });
  }

  // 3. Peak Ordering Hours
  const sortedHours = [...report.charts.hourlySales].sort((a, b) => b.orders - a.orders);
  if (sortedHours.length > 0) {
    const peak = sortedHours[0];
    const peakStr = `${String(peak.hour).padStart(2, "0")}:00 – ${String((peak.hour + 1) % 24).padStart(2, "0")}:00`;
    insights.push({
      id: "ins_peak_hour",
      category: "TIMING",
      priority: "HIGH",
      title: `Peak Kitchen Demand: ${peakStr}`,
      summary: `Your highest traffic window consistently occurs around ${peakStr}.`,
      evidence: `${peak.orders} orders totaling ${formatINR(peak.revenue)} recorded in this hour slot (30-day window).`,
      recommendation: `Pre-portion top tandoor and curry bases 45 minutes before ${peakStr} and schedule peak kitchen & cashier shift overlap.`,
    });
  }

  // 4. Inventory Replenishment Alert
  const lowItems = db
    .prepare(
      `SELECT name, current_stock, min_stock, unit, unit_cost
       FROM ingredients
       WHERE restaurant_id = ? ${branchId ? "AND branch_id = ?" : ""} AND current_stock <= min_stock
       ORDER BY (current_stock / MAX(min_stock, 0.1)) ASC LIMIT 5`
    )
    .all(...(branchId ? [restaurantId, branchId] : [restaurantId])) as {
    name: string;
    current_stock: number;
    min_stock: number;
    unit: string;
    unit_cost: number;
  }[];

  if (lowItems.length > 0) {
    const estCost = lowItems.reduce((s, i) => s + Math.max(0, i.min_stock * 2 - i.current_stock) * i.unit_cost, 0);
    insights.push({
      id: "ins_low_stock",
      category: "INVENTORY",
      priority: "HIGH",
      title: `${lowItems.length} Ingredient(s) Need Immediate Replenishment`,
      summary: lowItems.map((i) => `${i.name} (${i.current_stock}/${i.min_stock} ${i.unit})`).join(", "),
      evidence: `Restocking to 2× minimum threshold is estimated at ${formatINR(roundMoney(estCost))} based on current supplier unit costs.`,
      recommendation: `Issue purchase orders today to prevent mid-service sold-outs of signature dishes.`,
    });
  }

  // 5. Profitability & Expense Ratio
  if (report.kpis.netSales > 0) {
    const cogsPct = roundMoney((report.kpis.cogs / report.kpis.netSales) * 100);
    const expPct = roundMoney((report.kpis.operatingExpenses / report.kpis.netSales) * 100);
    const margin = roundMoney((report.kpis.estimatedNetProfit / report.kpis.netSales) * 100);
    insights.push({
      id: "ins_profit_margin",
      category: "REVENUE",
      priority: margin < 10 ? "HIGH" : "MEDIUM",
      title: `Cost Structure: ${cogsPct}% Food Cost • ${margin}% Net Margin`,
      summary: `Collected net sales of ${formatINR(report.kpis.netSales)} produced ${formatINR(report.kpis.grossProfit)} gross profit and ${formatINR(report.kpis.estimatedNetProfit)} estimated net profit.`,
      evidence: `COGS = ${formatINR(report.kpis.cogs)} (${cogsPct}%), Operating Expenses = ${formatINR(report.kpis.operatingExpenses)} (${expPct}%).`,
      recommendation:
        cogsPct > 35
          ? `Food cost exceeds the 32% hospitality benchmark — audit portioning and supplier unit rates.`
          : `Food cost is healthy. Focus on growing off-peak orders and repeat customer loyalty redemptions.`,
    });
  }

  // 6. Repeat Customer Opportunity
  const cusStats = db
    .prepare(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN total_orders >= 3 THEN 1 ELSE 0 END) AS regulars
       FROM customers WHERE restaurant_id = ?`
    )
    .get(restaurantId) as { total: number; regulars: number };
  if (cusStats.total > 0) {
    const pct = roundMoney((cusStats.regulars / cusStats.total) * 100);
    insights.push({
      id: "ins_loyalty",
      category: "CUSTOMER",
      priority: "MEDIUM",
      title: `Repeat Diner Base: ${pct}% Loyal Customers`,
      summary: `${cusStats.regulars} of ${cusStats.total} profiled guests have placed 3 or more orders.`,
      evidence: `Active loyalty program tracks Regular, Silver, Gold, and Platinum tiers.`,
      recommendation: `Target guests with 1–2 visits using a 10% comeback promo code (CHATKARA10) to accelerate tier upgrades.`,
    });
  }

  // 7. Multi-Branch Comparison
  if (report.charts.branchComparison.length > 1) {
    const best = report.charts.branchComparison[0];
    const second = report.charts.branchComparison[1];
    insights.push({
      id: "ins_branch",
      category: "BRANCH",
      priority: "LOW",
      title: `Leading Branch: ${best.name} (${best.city})`,
      summary: `${best.name} leads with ${formatINR(best.revenue)} revenue across ${best.orders} orders.`,
      evidence: `${second.name} generated ${formatINR(second.revenue)} (${second.orders} orders) during the same 30-day period.`,
      recommendation: `Compare ${best.name}'s top-selling dinner promotions and table turnover practices with ${second.name}.`,
    });
  }

  // 8. Unpaid / Pending Counter Bills
  if (report.kpis.pendingPaymentsCount > 0) {
    insights.push({
      id: "ins_unpaid",
      category: "REVENUE",
      priority: "MEDIUM",
      title: `${report.kpis.pendingPaymentsCount} Open Unpaid Bill(s) in POS`,
      summary: `${formatINR(report.kpis.pendingPaymentsAmount)} is currently awaiting settlement at the counter.`,
      evidence: `Excluded from Collected Revenue until verified & marked Paid per accounting policy.`,
      recommendation: `Review open dine-in tables on the Cashier POS screen before shift close.`,
    });
  }

  return {
    engine: process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY ? "LLM_ENHANCED_AVAILABLE" : "DETERMINISTIC_SQL_ANALYTICS",
    note: "All insights are computed directly from live database records (last 30 days). No fabricated predictions are shown.",
    generatedAt: new Date().toISOString(),
    metrics: report.kpis,
    lowStockForecast: lowItems,
    insights,
  };
}
