"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  CreditCard,
  Download,
  RefreshCw,
} from "lucide-react";
import {
  Card,
  PageHeader,
  StatusBadge,
  Badge,
  Button,
  Skeleton,
} from "@/components/ui/primitives";
import {
  RevenueAreaChart,
  PaymentPieChart,
  HourlyBarChart,
  CategoryBarChart,
} from "@/components/charts/AnalyticsCharts";
import { formatDateTime, formatINR, labelize } from "@/lib/utils";

interface DashboardPayload {
  range: { label: string; startDate: string; endDate: string };
  kpis: {
    todayRevenue: number;
    todayOrders: number;
    totalSales: number;
    grossRevenue: number;
    netSales: number;
    grossProfit: number;
    estimatedNetProfit: number;
    operatingExpenses: number;
    cogs: number;
    avgOrderValue: number;
    totalOrders: number;
    pendingOrders: number;
    preparingOrders?: number;
    readyOrders?: number;
    collectedOrders?: number;
    completedOrders: number;
    cancelledOrders: number;
    pendingPaymentsCount: number;
    pendingPaymentsAmount: number;
  };
  charts: {
    dailyRevenue: { day: string; revenue: number; gross_profit: number; orders: number }[];
    hourlySales: { hour: number; orders: number; revenue: number }[];
    paymentBreakdown: { method: string; amount: number; count: number }[];
    bestSelling: { name: string; category: string; qty_sold: number; revenue: number; profit: number }[];
    categoryPerformance: { category: string; revenue: number; qty_sold: number }[];
    tablePerformance: { table_number: string; label: string; orders: number; revenue: number }[];
  };
  recentOrders: {
    id: string;
    order_number: string;
    customer_name: string;
    table_number: string | null;
    order_type: string;
    item_count: number;
    total_amount: number;
    payment_method: string;
    payment_status: string;
    status: string;
    created_at: string;
  }[];
}

const DATE_PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "this_month", label: "This Month" },
  { key: "last_month", label: "Prev Month" },
];

export default function OwnerDashboardPage() {
  const [preset, setPreset] = useState("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (p = preset, f = customFrom, t = customTo) => {
    setLoading(true);
    const qs = new URLSearchParams({ preset: p });
    if (p === "custom" && f && t) {
      qs.set("from", f);
      qs.set("to", t);
    }
    const r = await fetch(`/api/dashboard?${qs.toString()}`);
    if (r.ok) setData(await r.json());
    setLoading(false);
  };

  useEffect(() => {
    load();
    const onSse = () => load();
    window.addEventListener("chatkara-sse", onSse);
    return () => window.removeEventListener("chatkara-sse", onSse);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  const k = data?.kpis;
  const kpiCards = k
    ? [
        { label: "Today's Revenue", val: formatINR(k.todayRevenue), sub: `${k.todayOrders} orders today (IST)`, icon: IndianRupee, tone: "text-[#E87932] bg-[#FDF1E8]" },
        { label: "Today's Orders", val: String(k.todayOrders), sub: "Saved 24/7 even logged out", icon: ShoppingBag, tone: "text-[#171717] bg-[#F3F1EB]" },
        { label: "Collected Sales", val: formatINR(k.totalSales), sub: `${data.range.label} (paid only)`, icon: TrendingUp, tone: "text-emerald-700 bg-emerald-50" },
        { label: "Avg. Order Value", val: formatINR(k.avgOrderValue), sub: `${k.totalOrders} orders in range`, icon: ShoppingBag, tone: "text-sky-700 bg-sky-50" },
        { label: "Active / Pending", val: String(k.pendingOrders), sub: `${k.preparingOrders ?? 0} prep • ${k.readyOrders ?? 0} ready • ${k.collectedOrders ?? 0} pickup`, icon: Clock, tone: "text-amber-700 bg-amber-50" },
        { label: "Completed Orders", val: String(k.completedOrders), sub: "Served & closed", icon: CheckCircle2, tone: "text-emerald-700 bg-emerald-50" },
        { label: "Pending Payments", val: String(k.pendingPaymentsCount), sub: `${formatINR(k.pendingPaymentsAmount)} unpaid`, icon: CreditCard, tone: "text-amber-700 bg-amber-50" },
        { label: "Cancelled Orders", val: String(k.cancelledOrders), sub: "Excluded from sales", icon: XCircle, tone: "text-red-700 bg-red-50" },
      ]
    : [];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Owner Overview"
        subtitle="Real-time & historical revenue synced from QR orders (Asia/Kolkata IST timezone)."
        actions={
          <>
            <div className="flex flex-wrap gap-1 rounded-xl border border-[#EAEAEA] bg-white p-1">
              {DATE_PRESETS.map((dp) => (
                <button
                  key={dp.key}
                  onClick={() => setPreset(dp.key)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    preset === dp.key ? "bg-[#171717] text-white" : "text-[#525252] hover:bg-[#F3F1EB]"
                  }`}
                >
                  {dp.label}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={() => load()}>
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
            <a
              href={`/api/analytics/export?type=orders&preset=${preset}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#171717] px-3 text-xs font-medium text-white hover:bg-[#2a2a2a]"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
            <Button variant="outline" size="sm" className="no-print" onClick={() => window.print()}>
              Print / PDF
            </Button>
          </>
        }
      />

      {/* Custom Date Range */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-[#6B665D]">Custom Range:</span>
        <input
          type="date"
          value={customFrom}
          onChange={(e) => setCustomFrom(e.target.value)}
          className="h-8 rounded-lg border border-[#EAEAEA] bg-white px-2"
        />
        <span className="text-[#8A857C]">to</span>
        <input
          type="date"
          value={customTo}
          onChange={(e) => setCustomTo(e.target.value)}
          className="h-8 rounded-lg border border-[#EAEAEA] bg-white px-2"
        />
        <Button
          size="sm"
          variant="outline"
          disabled={!customFrom || !customTo}
          onClick={() => {
            setPreset("custom");
            load("custom", customFrom, customTo);
          }}
        >
          Apply
        </Button>
      </div>

      {/* 8 Focused KPI Cards */}
      {loading && !data ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.label} className="p-4 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium text-[#6B665D]">{card.label}</div>
                    <div className="mt-1.5 text-xl font-bold tracking-tight text-[#171717]">{card.val}</div>
                    <div className="mt-0.5 text-[11px] text-[#8A857C]">{card.sub}</div>
                  </div>
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-8">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#171717]">Revenue &amp; Gross Profit Trend</h2>
                  <p className="text-[11px] text-[#6B665D]">Paid orders only • {data.range.label}</p>
                </div>
                <Badge tone="gold">Live SQL</Badge>
              </div>
              <RevenueAreaChart data={data.charts.dailyRevenue} />
            </Card>

            <Card className="p-5 lg:col-span-4">
              <h2 className="mb-3 text-sm font-semibold text-[#171717]">Payment Breakdown</h2>
              <PaymentPieChart data={data.charts.paymentBreakdown} />
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-6">
              <h2 className="mb-3 text-sm font-semibold text-[#171717]">Hourly Sales (IST)</h2>
              <HourlyBarChart data={data.charts.hourlySales} />
            </Card>
            <Card className="p-5 lg:col-span-6">
              <h2 className="mb-3 text-sm font-semibold text-[#171717]">Category Performance</h2>
              <CategoryBarChart data={data.charts.categoryPerformance} />
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-6">
              <h2 className="mb-3 text-sm font-semibold text-[#171717]">Best-Selling Dishes</h2>
              <div className="space-y-2.5">
                {data.charts.bestSelling.slice(0, 6).map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between text-xs border-b border-[#F3F1EB] pb-2 last:border-0">
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-semibold text-[#171717]">
                        <span className="mr-1.5 text-[#C49A55]">{idx + 1}.</span>
                        {item.name}
                      </div>
                      <div className="text-[10px] text-[#8A857C]">{item.category} • {item.qty_sold} sold</div>
                    </div>
                    <span className="shrink-0 font-semibold text-[#171717]">{formatINR(item.revenue)}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 lg:col-span-6">
              <h2 className="mb-3 text-sm font-semibold text-[#171717]">Top Tables by Revenue</h2>
              <div className="space-y-2.5">
                {data.charts.tablePerformance.slice(0, 6).map((tbl) => (
                  <div key={tbl.table_number} className="flex items-center justify-between text-xs border-b border-[#F3F1EB] pb-2 last:border-0">
                    <div>
                      <span className="font-semibold text-[#171717]">{tbl.label}</span>
                      <span className="ml-2 text-[10px] text-[#8A857C]">{tbl.orders} orders</span>
                    </div>
                    <span className="font-semibold text-[#171717]">{formatINR(tbl.revenue)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-[#171717]">Recent Orders</h2>
                <p className="text-[11px] text-[#6B665D]">Synchronized live from Customer QR Menu &amp; Manager Desk</p>
              </div>
              <Link href="/dashboard/orders" className="text-xs font-semibold text-[#E87932] hover:underline">
                Manage orders →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F5] text-[10px] uppercase tracking-wider text-[#6B665D]">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Table</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Time (IST)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F1EB]">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAF9F5]">
                      <td className="px-4 py-3 font-mono font-semibold text-[#171717]">{o.order_number}</td>
                      <td className="px-4 py-3">{o.customer_name || "Guest"}</td>
                      <td className="px-4 py-3">{o.table_number ? `T${o.table_number}` : "—"}</td>
                      <td className="px-4 py-3">{labelize(o.order_type)}</td>
                      <td className="px-4 py-3">{o.item_count}</td>
                      <td className="px-4 py-3 font-semibold">{formatINR(o.total_amount)}</td>
                      <td className="px-4 py-3 text-[#6B665D]">{labelize(o.payment_method)}</td>
                      <td className="px-4 py-3"><StatusBadge status={o.payment_status} /></td>
                      <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#6B665D]">{formatDateTime(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
