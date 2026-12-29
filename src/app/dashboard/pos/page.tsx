"use client";

import React, { useEffect, useState } from "react";
import {
  Search,
  CreditCard,
  Banknote,
  QrCode,
  Printer,
  RotateCcw,
  Plus,
  Minus,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
} from "@/components/ui/primitives";
import { CustomerReceiptView, type PrintableOrderData } from "@/components/print/PrintableDocs";
import { formatDateTime, formatINR, labelize, roundMoney } from "@/lib/utils";

interface PaymentRow {
  id: string;
  order_id: string;
  order_number: string;
  order_type: string;
  customer_name: string;
  table_number: string | null;
  amount: number;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  service_charge: number;
  packaging_fee: number;
  delivery_fee: number;
  method: string;
  status: string;
  is_demo_payment: number;
  receipt_number: string | null;
  gateway_payment_id: string | null;
  refund_amount: number;
  created_at: string;
  paid_at: string | null;
}

interface MenuItemLite {
  id: string;
  name: string;
  base_price: number;
  is_sold_out: number;
  is_available: number;
}

export default function PosCashierPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [tab, setTab] = useState<"PENDING" | "PAID" | "REFUNDED" | "ALL">("PENDING");
  const [search, setSearch] = useState("");
  const [settleModal, setSettleModal] = useState<PaymentRow | null>(null);
  const [settleMethod, setSettleMethod] = useState<"CASH" | "UPI" | "CARD" | "RAZORPAY_DEMO">("CASH");
  const [cashTendered, setCashTendered] = useState("");
  const [settling, setSettling] = useState(false);

  const [refundModal, setRefundModal] = useState<PaymentRow | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const [receiptOrder, setReceiptOrder] = useState<PrintableOrderData | null>(null);

  // Quick Walk-in POS Order Creator
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [menuItems, setMenuItems] = useState<MenuItemLite[]>([]);
  const [tables, setTables] = useState<{ id: string; label: string; status: string }[]>([]);
  const [posCart, setPosCart] = useState<{ item: MenuItemLite; qty: number }[]>([]);
  const [posType, setPosType] = useState<"DINE_IN" | "TAKEAWAY">("TAKEAWAY");
  const [posTableId, setPosTableId] = useState("");
  const [posGuest, setPosGuest] = useState("");
  const [posDiscount, setPosDiscount] = useState("0");

  const load = async () => {
    const r = await fetch(`/api/payments?status=${tab}`);
    if (r.ok) {
      const d = await r.json();
      setPayments(d.payments || []);
    }
  };

  useEffect(() => {
    load();
    const onSse = () => load();
    window.addEventListener("chatkara-sse", onSse);
    window.addEventListener("chatkara-branch-change", onSse);
    return () => {
      window.removeEventListener("chatkara-sse", onSse);
      window.removeEventListener("chatkara-branch-change", onSse);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const openNewOrder = async () => {
    const [mRes, tRes] = await Promise.all([fetch("/api/menu/items"), fetch("/api/tables")]);
    if (mRes.ok) {
      const md = await mRes.json();
      setMenuItems((md.items || []).filter((i: MenuItemLite) => i.is_available && !i.is_sold_out));
    }
    if (tRes.ok) {
      const td = await tRes.json();
      setTables(td.tables || []);
    }
    setPosCart([]);
    setNewOrderOpen(true);
  };

  const createPosOrder = async () => {
    if (posCart.length === 0) return toast.error("Add items to the POS bill first");
    const r = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderType: posType,
        tableId: posType === "DINE_IN" ? posTableId || null : null,
        customerName: posGuest || "Walk-in Guest",
        paymentMethod: "PAY_AT_COUNTER",
        discountAmount: Number(posDiscount) || 0,
        items: posCart.map((c) => ({ menuItemId: c.item.id, quantity: c.qty })),
      }),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Failed to create POS order");
    toast.success(`POS Order ${d.order.order_number} created & sent to kitchen!`);
    setNewOrderOpen(false);
    setTab("PENDING");
    load();
  };

  const confirmSettle = async () => {
    if (!settleModal) return;
    setSettling(true);
    try {
      const r = await fetch(`/api/payments/${settleModal.id}/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: settleMethod,
          cashTendered: settleMethod === "CASH" && cashTendered ? Number(cashTendered) : undefined,
        }),
      });
      const d = await r.json();
      if (!r.ok) return toast.error(d.error || "Settlement failed");
      toast.success(`Paid! Receipt ${d.receiptNumber}${d.loyaltyPointsAwarded ? ` (+${d.loyaltyPointsAwarded} loyalty pts)` : ""}`);
      setSettleModal(null);
      load();
    } finally {
      setSettling(false);
    }
  };

  const submitRefund = async () => {
    if (!refundModal) return;
    const r = await fetch(`/api/payments/${refundModal.id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: Number(refundAmount), reason: refundReason }),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Refund rejected");
    toast.success("Refund recorded in audit ledger");
    setRefundModal(null);
    load();
  };

  const viewReceipt = async (p: PaymentRow) => {
    const r = await fetch(`/api/orders/${p.order_id}`);
    if (r.ok) {
      const d = await r.json();
      setReceiptOrder({ ...d.order, items: d.items || [], receipt_number: p.receipt_number });
      await fetch(`/api/orders/${p.order_id}/print`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ printType: "RECEIPT" }),
      });
    }
  };

  const cancelOrder = async (orderId: string) => {
    const r = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED", cancelReason: "Cancelled by cashier at POS" }),
    });
    if (r.ok) {
      toast.success("Order cancelled");
      load();
    }
  };

  const filtered = payments.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.order_number.toLowerCase().includes(q) ||
      (p.customer_name || "").toLowerCase().includes(q) ||
      (p.table_number || "").toLowerCase().includes(q) ||
      (p.receipt_number || "").toLowerCase().includes(q)
    );
  });

  const posSubtotal = roundMoney(posCart.reduce((s, c) => s + c.item.base_price * c.qty, 0));

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Cashier & POS Terminal"
        subtitle="Settle Pay-at-Counter bills, verify online payments, issue GST receipts, and manage refunds."
        actions={
          <Button onClick={openNewOrder}>
            <Plus className="h-4 w-4" />
            New Walk-In / POS Bill
          </Button>
        }
      />

      {/* Tabs & Fast Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 rounded-xl border border-[#EAEAEA] bg-white p-1">
          {(["PENDING", "PAID", "REFUNDED", "ALL"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === t ? "bg-[#E87932] text-white" : "text-[#525252] hover:bg-[#F3F1EB]"
              }`}
            >
              {t === "PENDING" ? "Unpaid Queue" : t === "PAID" ? "Paid Bills" : t === "REFUNDED" ? "Refunds" : "All"}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A958C]" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order, table, guest..." className="pl-9" />
        </div>
      </div>

      {/* Billing Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase tracking-wider text-[#6B665D]">
              <tr>
                <th className="px-4 py-3">Order / Receipt</th>
                <th className="px-4 py-3">Guest &amp; Table</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#6B665D]">
                    No bills in this queue.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAF9F5]">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-[#171717]">{p.order_number}</div>
                      {p.receipt_number && <div className="text-[10px] text-[#8A857C]">{p.receipt_number}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{p.customer_name || "Guest"}</div>
                      {p.table_number && <div className="text-[10px] text-[#E87932] font-semibold">Table {p.table_number}</div>}
                    </td>
                    <td className="px-4 py-3">{labelize(p.order_type)}</td>
                    <td className="px-4 py-3">{labelize(p.method)}{p.is_demo_payment === 1 && <span className="ml-1 text-[9px] text-[#8A6D3B]">(Demo)</span>}</td>
                    <td className="px-4 py-3 font-bold text-[#171717]">{formatINR(p.amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-3 text-[#6B665D] whitespace-nowrap">{formatDateTime(p.paid_at || p.created_at)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      {p.status === "PENDING" && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => {
                              setSettleModal(p);
                              setSettleMethod("CASH");
                              setCashTendered(String(p.amount));
                            }}
                          >
                            Collect Payment
                          </Button>
                          <Button size="sm" variant="ghost" title="Cancel Order" onClick={() => cancelOrder(p.order_id)}>
                            <XCircle className="h-3.5 w-3.5 text-red-500" />
                          </Button>
                        </>
                      )}
                      {p.status === "PAID" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRefundModal(p);
                            setRefundAmount(String(p.amount));
                            setRefundReason("");
                          }}
                        >
                          <RotateCcw className="h-3 w-3" />
                          Refund
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => viewReceipt(p)} title="Receipt">
                        <Printer className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Settle Payment Modal */}
      <Modal
        open={Boolean(settleModal)}
        onClose={() => setSettleModal(null)}
        title={`Collect Payment — ${settleModal?.order_number || ""}`}
        description={`Amount Due: ${formatINR(settleModal?.amount || 0)}`}
      >
        {settleModal && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { key: "CASH", label: "Cash", icon: Banknote },
                { key: "UPI", label: "UPI / QR", icon: QrCode },
                { key: "CARD", label: "Card Terminal", icon: CreditCard },
                { key: "RAZORPAY_DEMO", label: "Razorpay (Demo)", icon: CreditCard },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setSettleMethod(m.key as typeof settleMethod)}
                    className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold cursor-pointer ${
                      settleMethod === m.key ? "border-[#E87932] bg-[#FDF7F2] text-[#C85A17]" : "border-[#EAEAEA]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {m.label}
                  </button>
                );
              })}
            </div>
            {settleMethod === "CASH" && (
              <div>
                <Label>Cash Tendered (INR)</Label>
                <Input type="number" value={cashTendered} onChange={(e) => setCashTendered(e.target.value)} />
                <div className="mt-1.5 text-xs text-emerald-700 font-semibold">
                  Change to Return: {formatINR(Math.max(0, Number(cashTendered || 0) - settleModal.amount))}
                </div>
              </div>
            )}
            <Button className="w-full" size="lg" loading={settling} onClick={confirmSettle}>
              Confirm {formatINR(settleModal.amount)} Paid
            </Button>
          </div>
        )}
      </Modal>

      {/* Refund Modal */}
      <Modal open={Boolean(refundModal)} onClose={() => setRefundModal(null)} title="Authorized Refund">
        <div className="space-y-4">
          <div>
            <Label>Refund Amount (INR)</Label>
            <Input type="number" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} />
          </div>
          <div>
            <Label>Reason for Refund *</Label>
            <Input value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Item returned / billing correction" />
          </div>
          <Button variant="danger" className="w-full" onClick={submitRefund}>
            Process Refund
          </Button>
        </div>
      </Modal>

      {/* Receipt Preview */}
      <Modal open={Boolean(receiptOrder)} onClose={() => setReceiptOrder(null)} title="GST Customer Receipt">
        {receiptOrder && (
          <div className="flex flex-col items-center gap-4">
            <CustomerReceiptView order={receiptOrder} />
            <Button className="no-print" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print Receipt
            </Button>
          </div>
        )}
      </Modal>

      {/* Walk-in POS Order Modal */}
      <Modal open={newOrderOpen} onClose={() => setNewOrderOpen(false)} title="Create POS Order" maxWidth="max-w-3xl">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            <Label>Tap Dish to Add</Label>
            {menuItems.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() =>
                  setPosCart((prev) => {
                    const ex = prev.find((p) => p.item.id === it.id);
                    if (ex) return prev.map((p) => (p.item.id === it.id ? { ...p, qty: p.qty + 1 } : p));
                    return [...prev, { item: it, qty: 1 }];
                  })
                }
                className="flex w-full items-center justify-between rounded-lg border border-[#EAEAEA] px-3 py-2 text-xs hover:border-[#E87932] hover:bg-[#FDF7F2] cursor-pointer"
              >
                <span className="font-medium text-left">{it.name}</span>
                <span className="font-bold">{formatINR(it.base_price)}</span>
              </button>
            ))}
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Select value={posType} onChange={(e) => setPosType(e.target.value as "DINE_IN" | "TAKEAWAY")}>
                <option value="TAKEAWAY">Takeaway</option>
                <option value="DINE_IN">Dine-In</option>
              </Select>
              {posType === "DINE_IN" && (
                <Select value={posTableId} onChange={(e) => setPosTableId(e.target.value)}>
                  <option value="">Select Table</option>
                  {tables.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </Select>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input value={posGuest} onChange={(e) => setPosGuest(e.target.value)} placeholder="Guest name" />
              <Input type="number" value={posDiscount} onChange={(e) => setPosDiscount(e.target.value)} placeholder="Discount ₹" />
            </div>
            <div className="rounded-xl border border-[#EAEAEA] bg-[#FAF9F5] p-3 min-h-[160px] space-y-2">
              {posCart.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#8A857C]">Select items from the left</div>
              ) : (
                posCart.map((c) => (
                  <div key={c.item.id} className="flex items-center justify-between text-xs">
                    <span className="truncate flex-1">{c.item.name}</span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => setPosCart((p) => p.map((x) => x.item.id === c.item.id ? { ...x, qty: x.qty - 1 } : x).filter((x) => x.qty > 0))} className="p-1 cursor-pointer"><Minus className="h-3 w-3" /></button>
                      <span className="w-4 text-center font-bold">{c.qty}</span>
                      <button onClick={() => setPosCart((p) => p.map((x) => x.item.id === c.item.id ? { ...x, qty: x.qty + 1 } : x))} className="p-1 cursor-pointer"><Plus className="h-3 w-3" /></button>
                      <button onClick={() => setPosCart((p) => p.filter((x) => x.item.id !== c.item.id))} className="p-1 text-red-500 cursor-pointer"><Trash2 className="h-3 w-3" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-between text-sm font-bold">
              <span>Subtotal (before GST)</span>
              <span>{formatINR(Math.max(0, posSubtotal - (Number(posDiscount) || 0)))}</span>
            </div>
            <Button className="w-full" onClick={createPosOrder}>Send Order to Kitchen</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
