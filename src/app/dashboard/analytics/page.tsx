"use client";

import React, { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { Card, PageHeader, Button, Skeleton } from "@/components/ui/primitives";
import {
  RevenueAreaChart,
  HourlyBarChart,
  CategoryBarChart,
  BranchComparisonChart,
  PaymentPieChart,
} from "@/components/charts/AnalyticsCharts";
import { formatINR } from "@/lib/utils";

export default function AnalyticsReportsPage() {
  const [preset, setPreset] = useState("30d");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/dashboard?preset=${preset}`)
      .then((r) => r.json())
      .then(setData);
  }, [preset]);

  const exports = [
    { key: "orders", label: "Sales & Orders CSV" },
    { key: "products", label: "Product Performance CSV" },
    { key: "expenses", label: "Expenses Ledger CSV" },
    { key: "inventory", label: "Inventory Valuation CSV" },
    { key: "customers", label: "Customers & Loyalty CSV" },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Revenue, Profit & Reporting Center"
        subtitle="Strict accounting rules: unpaid orders are excluded from collected revenue and COGS/expenses separate revenue from profit."
        actions={
          <>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="h-9 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium"
            >
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Previous Month</option>
            </select>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print Report
            </Button>
          </>
        }
      />

      {/* Export Center */}
      <Card className="no-print p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-2 text-xs font-semibold text-[#525252]">Export Reports:</span>
          {exports.map((ex) => (
            <a
              key={ex.key}
              href={`/api/analytics/export?type=${ex.key}&preset=${preset}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-[#FAF9F5] px-3 text-xs font-medium text-[#171717] hover:bg-[#EFEBE1]"
            >
              <Download className="h-3.5 w-3.5 text-[#E87932]" />
              {ex.label}
            </a>
          ))}
        </div>
      </Card>

      {!data ? (
        <Skeleton className="h-96" />
      ) : (
        <>
          {/* Accounting Waterfall */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Gross Revenue (Food)", value: data.kpis.grossRevenue },
              { label: "Discounts & Refunds", value: -(data.kpis.totalDiscounts + data.kpis.totalRefunds) },
              { label: "Net Sales", value: data.kpis.netSales },
              { label: "Cost of Goods Sold (COGS)", value: -data.kpis.cogs },
              { label: "Gross Profit", value: data.kpis.grossProfit },
              { label: "Operating Expenses", value: -data.kpis.operatingExpenses },
              { label: "Estimated Net Profit", value: data.kpis.estimatedNetProfit },
              { label: "GST Tax Collected", value: data.kpis.taxCollected },
            ].map((item) => (
              <Card key={item.label} className="p-4">
                <div className="text-[11px] font-medium text-[#6B665D]">{item.label}</div>
                <div className={`mt-1 text-xl font-bold ${item.value < 0 ? "text-red-700" : "text-[#171717]"}`}>
                  {formatINR(item.value)}
                </div>
              </Card>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-8">
              <h2 className="mb-3 text-sm font-semibold">Daily Revenue vs Gross Profit</h2>
              <RevenueAreaChart data={data.charts.dailyRevenue} />
            </Card>
            <Card className="p-5 lg:col-span-4">
              <h2 className="mb-3 text-sm font-semibold">Payment Methods</h2>
              <PaymentPieChart data={data.charts.paymentBreakdown} />
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Peak Hourly Performance</h2>
              <HourlyBarChart data={data.charts.hourlySales} />
            </Card>
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Category Revenue</h2>
              <CategoryBarChart data={data.charts.categoryPerformance} />
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Table-Wise Performance</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
                    <tr><th className="px-3 py-2">Table</th><th className="px-3 py-2">Orders</th><th className="px-3 py-2 text-right">Paid Revenue</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F1EB]">
                    {data.charts.tablePerformance.map((t: { table_number: string; label: string; orders: number; revenue: number }) => (
                      <tr key={t.label}>
                        <td className="px-3 py-2 font-medium">{t.label}</td>
                        <td className="px-3 py-2">{t.orders}</td>
                        <td className="px-3 py-2 text-right font-semibold">{formatINR(t.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Branch Comparison</h2>
              <BranchComparisonChart data={data.charts.branchComparison} />
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Least-Selling Items (Optimization Opportunities)</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {data.charts.leastSelling.map((i: { name: string; category: string; qty_sold: number; revenue: number }) => (
                <div key={i.name} className="rounded-lg border border-[#EAEAEA] bg-[#FAF9F5] p-3 text-xs">
                  <div className="truncate font-semibold">{i.name}</div>
                  <div className="text-[10px] text-[#6B665D]">{i.category}</div>
                  <div className="mt-1 font-bold text-[#C85A17]">{i.qty_sold} sold • {formatINR(i.revenue)}</div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
