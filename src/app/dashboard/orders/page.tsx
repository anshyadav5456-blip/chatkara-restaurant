"use client";

import React, { useEffect, useState } from "react";
import { Search, Printer, Receipt, CheckCircle2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  PageHeader,
  Input,
  Select,
  StatusBadge,
  Button,
  Modal,
  Badge,
} from "@/components/ui/primitives";
import { CustomerReceiptView, KitchenTicketView, type PrintableOrderData } from "@/components/print/PrintableDocs";
import { formatDateTime, formatINR, labelize } from "@/lib/utils";

interface OrderRow extends PrintableOrderData {
  id: string;
  status: string;
  branch_name: string;
  payment_id?: string | null;
  waiter_name?: string | null;
}

const ACTIVE_STATUSES = "NEW,ACCEPTED,PREPARING,READY,COLLECTED,OUT_FOR_DELIVERY";

function getNextAction(status: string): { next: string; label: string; variant: "primary" | "secondary" | "outline" | "gold" } | null {
  switch (status) {
    case "NEW":
      return { next: "ACCEPTED", label: "Accept", variant: "primary" };
    case "ACCEPTED":
      return { next: "PREPARING", label: "Start Prep", variant: "gold" };
    case "PREPARING":
      return { next: "READY", label: "Mark Ready", variant: "secondary" };
    case "READY":
      return { next: "COLLECTED", label: "Collected", variant: "outline" };
    case "COLLECTED":
      return { next: "SERVED", label: "Mark Served", variant: "primary" };
    case "SERVED":
    case "OUT_FOR_DELIVERY":
      return { next: "COMPLETED", label: "Complete", variant: "secondary" };
    default:
      return null;
  }
}

interface TodaySummary {
  kpis: {
    todayRevenue: number;
    todayOrders: number;
    totalSales: number;
    avgOrderValue: number;
    pendingPaymentsCount: number;
    pendingPaymentsAmount: number;
  };
  charts: {
    tablePerformance: { table_number: string; label: string; orders: number; revenue: number }[];
    paymentBreakdown: { method: string; amount: number; count: number }[];
  };
}

export default function OrdersDeskPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [todaySummary, setTodaySummary] = useState<TodaySummary | null>(null);
  const [search, setSearch] = useState("");
  const [viewTab, setViewTab] = useState<"ACTIVE" | "ALL">("ACTIVE");
  const [status, setStatus] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [waiterName, setWaiterName] = useState("Rahul");
  const [previewOrder, setPreviewOrder] = useState<{ order: OrderRow; mode: "RECEIPT" | "KOT" } | null>(null);

  const load = async () => {
    setLoading(true);
    const effectiveStatus = viewTab === "ACTIVE" && status === "ALL" ? ACTIVE_STATUSES : status;
    const qs = new URLSearchParams({ status: effectiveStatus, type, limit: "100" });
    if (search.trim()) qs.set("search", search.trim());
    const [r, dashRes] = await Promise.all([
      fetch(`/api/orders?${qs.toString()}`),
      fetch("/api/dashboard?preset=today"),
    ]);
    if (r.ok) {
      const d = await r.json();
      setOrders(d.orders || []);
    }
    if (dashRes.ok) {
      setTodaySummary(await dashRes.json());
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    const onSse = () => load();
    window.addEventListener("chatkara-sse", onSse);
    return () => window.removeEventListener("chatkara-sse", onSse);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewTab, status, type]);

  const updateStatus = async (id: string, nextStatus: string) => {
    const payload: Record<string, unknown> = { status: nextStatus };
    if (nextStatus === "COLLECTED" || nextStatus === "SERVED") {
      payload.waiterName = waiterName.trim() || "Floor Staff";
    }
    const r = await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (r.ok) {
      toast.success(`Order updated to ${labelize(nextStatus)}`);
      load();
    } else {
      const d = await r.json();
      toast.error(d.error || "Failed to update order");
    }
  };

  const settlePayment = async (o: OrderRow) => {
    if (!o.payment_id) {
      toast.error("No pending payment record found for this order.");
      return;
    }
    const method = o.payment_method === "UPI_QR" ? "UPI_QR" : "CASH";
    const r = await fetch(`/api/payments/${o.payment_id}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method }),
    });
    const d = await r.json();
    if (r.ok) {
      toast.success(`Payment confirmed! Receipt ${d.receiptNumber || ""}`);
      load();
    } else {
      toast.error(d.error || "Could not confirm payment");
    }
  };

  const printDoc = async (order: OrderRow, mode: "RECEIPT" | "KOT") => {
    await fetch(`/api/orders/${order.id}/print`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ printType: mode }),
    });
    setPreviewOrder({ order, mode });
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Orders Desk"
        subtitle="Manage incoming QR orders end-to-end: Accept → Prepare → Ready → Collected → Served & confirm payments."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-2.5 h-8 text-xs">
              <span className="text-[#6B665D]">Server:</span>
              <input
                value={waiterName}
                onChange={(e) => setWaiterName(e.target.value)}
                className="w-20 bg-transparent font-medium text-[#171717] focus:outline-none"
                placeholder="Waiter"
              />
            </div>
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        }
      />

      {/* Today's Overall Sale Summary + Table-Wise Breakdown */}
      {todaySummary && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <div className="text-[11px] font-medium text-[#6B665D]">Today&apos;s Overall Sale (IST)</div>
              <div className="mt-1 text-xl font-bold text-[#171717]">
                {formatINR(todaySummary.kpis.totalSales + todaySummary.kpis.pendingPaymentsAmount)}
              </div>
              <div className="text-[11px] text-[#8A857C]">{todaySummary.kpis.todayOrders} orders today</div>
            </Card>
            <Card className="p-4">
              <div className="text-[11px] font-medium text-[#6B665D]">Collected Today (Paid)</div>
              <div className="mt-1 text-xl font-bold text-emerald-700">{formatINR(todaySummary.kpis.todayRevenue)}</div>
              <div className="text-[11px] text-[#8A857C]">
                {todaySummary.charts.paymentBreakdown.map((p) => `${labelize(p.method)} ${formatINR(p.amount)}`).join(" • ") || "No paid orders yet"}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-[11px] font-medium text-[#6B665D]">Pending Counter Bills</div>
              <div className="mt-1 text-xl font-bold text-amber-700">{formatINR(todaySummary.kpis.pendingPaymentsAmount)}</div>
              <div className="text-[11px] text-[#8A857C]">{todaySummary.kpis.pendingPaymentsCount} unpaid</div>
            </Card>
            <Card className="p-4">
              <div className="text-[11px] font-medium text-[#6B665D]">Avg. Order Value</div>
              <div className="mt-1 text-xl font-bold text-[#E87932]">{formatINR(todaySummary.kpis.avgOrderValue)}</div>
              <div className="text-[11px] text-[#8A857C]">Today&apos;s paid average</div>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] px-4 py-2.5">
              <span className="text-xs font-semibold text-[#171717]">Today&apos;s Sale — Table-Wise Breakdown</span>
              <Badge tone="gold">Today Overall</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F5] text-[10px] uppercase tracking-wider text-[#6B665D]">
                  <tr>
                    <th className="px-4 py-2">Table</th>
                    <th className="px-4 py-2">Orders</th>
                    <th className="px-4 py-2 text-right">Collected Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F1EB]">
                  {todaySummary.charts.tablePerformance.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-4 text-center text-[#6B665D]">No table sales recorded today yet.</td>
                    </tr>
                  ) : (
                    todaySummary.charts.tablePerformance.map((tp) => (
                      <tr key={tp.table_number} className="hover:bg-[#FAF9F5]">
                        <td className="px-4 py-2"><Badge tone="dark" className="font-mono">T{tp.table_number}</Badge> <span className="ml-1 text-[#525252]">{tp.label}</span></td>
                        <td className="px-4 py-2 font-medium">{tp.orders}</td>
                        <td className="px-4 py-2 text-right font-semibold text-emerald-700">{formatINR(tp.revenue)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Tabs + Filters */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-[#EAEAEA] bg-[#F8F6F1] p-1">
          <button
            type="button"
            onClick={() => {
              setViewTab("ACTIVE");
              setStatus("ALL");
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              viewTab === "ACTIVE" ? "bg-[#171717] text-white" : "text-[#525252] hover:bg-white"
            }`}
          >
            Active Orders
          </button>
          <button
            type="button"
            onClick={() => {
              setViewTab("ALL");
              setStatus("ALL");
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              viewTab === "ALL" ? "bg-[#171717] text-white" : "text-[#525252] hover:bg-white"
            }`}
          >
            All History (IST)
          </button>
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A958C]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search order ID, guest, table..."
            className="pl-9"
          />
        </div>
        <Select className="w-36" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="ALL">All Types</option>
          <option value="DINE_IN">Dine-In QR</option>
          <option value="TAKEAWAY">Takeaway</option>
          <option value="DELIVERY">Delivery</option>
        </Select>
        <Select
          className="w-40"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            if (e.target.value !== "ALL") setViewTab("ALL");
          }}
        >
          <option value="ALL">All Statuses</option>
          <option value="AWAITING_PAYMENT">Awaiting Payment</option>
          <option value="NEW">New</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="PREPARING">Preparing</option>
          <option value="READY">Ready</option>
          <option value="COLLECTED">Collected</option>
          <option value="SERVED">Served</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </Select>
        <Button variant="secondary" size="sm" onClick={load}>Filter</Button>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase tracking-wider text-[#6B665D]">
              <tr>
                <th className="px-4 py-3">Table / Order</th>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Time (IST)</th>
                <th className="px-4 py-3 text-right">Workflow Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {!loading && orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-xs text-[#6B665D]">
                    {viewTab === "ACTIVE" ? "No active orders right now. Switch to All History to inspect completed orders." : "No orders match your filter."}
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const action = getNextAction(o.status);
                  return (
                    <tr key={o.id} className="hover:bg-[#FAF9F5]">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {o.table_number ? (
                            <Badge tone="dark" className="font-mono">T{o.table_number}</Badge>
                          ) : (
                            <Badge tone="neutral">{labelize(o.order_type)}</Badge>
                          )}
                          <span className="font-mono font-semibold text-[#171717]">{o.order_number}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{o.customer_name || "Guest"}</div>
                        {o.waiter_name && (
                          <div className="text-[10px] text-[#8A6D3B]">Server: {o.waiter_name}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-[230px] text-[#525252]">
                        <div className="line-clamp-2">
                          {o.items.map((i) => `${i.quantity}× ${i.item_name}`).join(", ")}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">{formatINR(o.total_amount)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={o.payment_status} />
                          <span className="text-[10px] text-[#8A857C]">{labelize(o.payment_method)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap"><StatusBadge status={o.status} /></td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#6B665D]">{formatDateTime(o.created_at)}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {o.payment_status === "PENDING" && o.status !== "CANCELLED" && o.payment_id && (
                            <Button size="sm" variant="outline" onClick={() => settlePayment(o)}>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                              Mark Paid
                            </Button>
                          )}
                          {action && (
                            <Button size="sm" variant={action.variant} onClick={() => updateStatus(o.id, action.next)}>
                              {action.label}
                            </Button>
                          )}
                          {["AWAITING_PAYMENT", "NEW", "ACCEPTED"].includes(o.status) && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 border-red-200 hover:bg-red-50"
                              onClick={async () => {
                                const reason = window.prompt(`Reason to reject/cancel ${o.order_number}:`, "Out of stock / customer request");
                                if (!reason) return;
                                const r = await fetch(`/api/orders/${o.id}`, {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ status: "CANCELLED", rejectReason: reason }),
                                });
                                if (r.ok) {
                                  toast.success(`Order ${o.order_number} rejected`);
                                  load();
                                } else {
                                  const d = await r.json();
                                  toast.error(d.error || "Could not reject order");
                                }
                              }}
                            >
                              Reject
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" title="Print KOT" onClick={() => printDoc(o, "KOT")}>
                            <Printer className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" title="View Receipt" onClick={() => printDoc(o, "RECEIPT")}>
                            <Receipt className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(previewOrder)}
        onClose={() => setPreviewOrder(null)}
        title={previewOrder?.mode === "KOT" ? "Kitchen Order Ticket (80mm)" : "Customer Tax Receipt"}
      >
        {previewOrder && (
          <div className="flex flex-col items-center gap-4">
            {previewOrder.mode === "KOT" ? (
              <KitchenTicketView order={previewOrder.order} isReprint />
            ) : (
              <CustomerReceiptView order={previewOrder.order} />
            )}
            <Button className="no-print" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Now
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
