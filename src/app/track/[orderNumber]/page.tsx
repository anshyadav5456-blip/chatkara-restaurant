"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  ChefHat,
  Utensils,
  Bike,
  CreditCard,
  Star,
  Printer,
  ShieldAlert,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";
import {
  BrandLogo,
  Badge,
  Button,
  Card,
  Label,
  Textarea,
  StatusBadge,
  Skeleton,
} from "@/components/ui/primitives";
import { CustomerReceiptView, type PrintableOrderData } from "@/components/print/PrintableDocs";
import { cn, formatDateTime, formatINR, labelize } from "@/lib/utils";

const DINE_STEPS = [
  { key: "NEW", label: "Order Received", icon: Clock },
  { key: "ACCEPTED", label: "Accepted", icon: CheckCircle2 },
  { key: "PREPARING", label: "Preparing", icon: ChefHat },
  { key: "READY", label: "Ready", icon: Utensils },
  { key: "COLLECTED", label: "Collected", icon: Utensils },
  { key: "SERVED", label: "Served", icon: CheckCircle2 },
];

const DELIVERY_STEPS = [
  { key: "NEW", label: "Order Placed", icon: Clock },
  { key: "ACCEPTED", label: "Accepted", icon: CheckCircle2 },
  { key: "PREPARING", label: "Preparing", icon: ChefHat },
  { key: "READY", label: "Ready", icon: Utensils },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery", icon: Bike },
  { key: "DELIVERED", label: "Delivered", icon: CheckCircle2 },
];

export default function OrderTrackingPage() {
  const params = useParams<{ orderNumber: string }>();
  const searchParams = useSearchParams();
  const orderNumber = params?.orderNumber || "";
  const token = searchParams.get("token") || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<(PrintableOrderData & { id: string; status: string; waiter_name?: string | null; collected_at?: string | null; served_at?: string | null }) | null>(null);
  const [events, setEvents] = useState<{ id: string; message: string; actor_name: string; created_at: string }[]>([]);
  const [delivery, setDelivery] = useState<{ status: string; driver_name?: string; driver_phone?: string } | null>(null);
  const [existingReview, setExistingReview] = useState<{ overall_rating: number; comment?: string } | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  // Payment & Review state
  const [paying, setPaying] = useState(false);
  const [overallRating, setOverallRating] = useState(5);
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [comment, setComment] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);

  const loadOrder = async () => {
    try {
      const qs = token ? `?token=${encodeURIComponent(token)}` : "";
      const r = await fetch(`/api/public/orders/${encodeURIComponent(orderNumber)}${qs}`);
      const d = await r.json();
      if (!r.ok) {
        setError(d.error || "Unable to load order");
        return;
      }
      setOrder({ ...d.order, items: d.items || [], receipt_number: d.payment?.receipt_number });
      setEvents(d.events || []);
      setDelivery(d.delivery || null);
      setExistingReview(d.existingReview || null);
      setError(null);
    } catch {
      setError("Network error while tracking order");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!orderNumber) return;
    loadOrder();
    if (!token) return;
    const es = new EventSource(`/api/sse?trackingToken=${encodeURIComponent(token)}`);
    es.addEventListener("ready", () => setLiveConnected(true));
    es.addEventListener("update", () => loadOrder());
    es.onerror = () => setLiveConnected(false);
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderNumber, token]);

  const payDemo = async () => {
    setPaying(true);
    try {
      const r = await fetch("/api/public/payments/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, trackingToken: token, outcome: "SUCCESS" }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error || "Payment failed");
        return;
      }
      toast.success("Demo Payment Confirmed! (No real money charged)");
      loadOrder();
    } finally {
      setPaying(false);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const r = await fetch("/api/public/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          trackingToken: token,
          overallRating,
          foodRating,
          serviceRating,
          comment,
          suggestion,
        }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error || "Could not submit review");
        return;
      }
      toast.success("Thank you for your feedback!");
      loadOrder();
    } finally {
      setSubmittingReview(false);
    }
  };

  const steps = order?.order_type === "DELIVERY" ? DELIVERY_STEPS : DINE_STEPS;
  const statusRank: Record<string, number> = {
    NEW: 0, ACCEPTED: 1, PREPARING: 2, READY: 3, COLLECTED: 4, OUT_FOR_DELIVERY: 4, SERVED: 5, DELIVERED: 5, COMPLETED: 5,
  };
  const currentRank = order ? statusRank[order.status] ?? 0 : 0;

  return (
    <div className="min-h-screen bg-[#F8F6F1] pb-16">
      <header className="no-print border-b border-[#EAEAEA] bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link href="/menu" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525252] hover:text-[#171717]">
            <ArrowLeft className="h-3.5 w-3.5" />
            Menu
          </Link>
          <BrandLogo compact />
          <div className="flex items-center gap-1.5 text-[11px]">
            <span className={cn("h-2 w-2 rounded-full", liveConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-400")} />
            <span className="text-[#525252]">{liveConnected ? "Live Updates" : "Synced"}</span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pt-6 space-y-5">
        {loading ? (
          <Skeleton className="h-64 w-full rounded-2xl" />
        ) : error || !order ? (
          <Card className="p-8 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-red-500" />
            <h1 className="mt-3 font-serif text-xl font-bold text-[#171717]">Protected Order Link</h1>
            <p className="mt-1 text-sm text-[#6B665D]">{error}</p>
            <Link href="/menu" className="mt-5 inline-flex rounded-xl bg-[#171717] px-5 py-2.5 text-xs font-semibold text-white">
              Return to Digital Menu
            </Link>
          </Card>
        ) : (
          <>
            <Card className="no-print p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest text-[#C49A55]">
                    {order.restaurant_name} • {order.branch_name}
                  </div>
                  <h1 className="mt-1 font-serif text-2xl font-bold text-[#171717]">
                    Order {order.order_number}
                  </h1>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#6B665D]">
                    <span>{labelize(order.order_type)}</span>
                    {order.table_number && <Badge tone="orange">Table {order.table_number}</Badge>}
                    <span>• Placed {formatDateTime(order.created_at)}</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <StatusBadge status={order.status} />
                  <StatusBadge status={order.payment_status} />
                </div>
              </div>

              {/* Progress Timeline */}
              {order.status === "CANCELLED" ? (
                <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                  This order was cancelled. If you paid online, please speak with the manager regarding a refund.
                </div>
              ) : (
                <div className="mt-7 grid grid-cols-3 gap-y-4 gap-x-1 sm:grid-cols-6 sm:gap-2">
                  {steps.map((step, idx) => {
                    const done = currentRank >= idx;
                    const Icon = step.icon;
                    return (
                      <div key={step.key} className="flex flex-col items-center text-center">
                        <div
                          className={cn(
                            "flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border-2 transition-all",
                            done
                              ? "border-[#E87932] bg-[#E87932] text-white"
                              : "border-[#EAEAEA] bg-[#FAF9F5] text-[#9A958C]"
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className={cn("mt-1.5 text-[10px] font-medium", done ? "text-[#171717]" : "text-[#9A958C]")}>
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {order.waiter_name && (
                <div className="mt-5 flex items-center justify-between rounded-xl border border-[#E8D5B0] bg-[#FBF6EC] px-4 py-3 text-xs text-[#8A6D3B]">
                  <div>
                    <div className="font-semibold">Serving Waiter: {order.waiter_name}</div>
                    {order.collected_at && <div className="text-[11px] opacity-85">Collected at {formatDateTime(order.collected_at)}</div>}
                  </div>
                  <StatusBadge status={order.status} />
                </div>
              )}

              {delivery?.driver_name && (
                <div className="mt-5 flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
                  <div>
                    <div className="font-semibold">Delivery Partner: {delivery.driver_name}</div>
                    <div className="text-[11px] opacity-80">{delivery.driver_phone}</div>
                  </div>
                  <StatusBadge status={delivery.status} />
                </div>
              )}
            </Card>

            {/* Items & Bill Card */}
            <Card className="no-print p-6">
              <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
                <h2 className="text-sm font-semibold text-[#171717]">Order Summary</h2>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowReceipt((v) => !v)}>
                    <Printer className="h-3.5 w-3.5" />
                    {showReceipt ? "Hide Receipt" : "View Receipt"}
                  </Button>
                </div>
              </div>
              <div className="mt-4 divide-y divide-[#F3F1EB]">
                {order.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-[#171717]">{it.quantity}× {it.item_name}</span>
                      {it.variant_name && <span className="ml-1 text-[#6B665D]">({it.variant_name})</span>}
                      {it.instructions && <div className="text-[10px] italic text-[#C85A17]">Note: {it.instructions}</div>}
                    </div>
                    <span className="font-medium text-[#171717]">{formatINR(it.line_total)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-1 border-t border-[#EAEAEA] pt-3 text-xs">
                <div className="flex justify-between text-[#6B665D]"><span>Subtotal</span><span>{formatINR(order.subtotal)}</span></div>
                {order.discount_amount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatINR(order.discount_amount)}</span></div>}
                <div className="flex justify-between text-[#6B665D]"><span>GST ({order.tax_rate_percent}%)</span><span>{formatINR(order.tax_amount)}</span></div>
                {(order.service_charge ?? 0) > 0 && <div className="flex justify-between text-[#6B665D]"><span>Service Charge</span><span>{formatINR(order.service_charge!)}</span></div>}
                {(order.packaging_fee ?? 0) > 0 && <div className="flex justify-between text-[#6B665D]"><span>Packaging</span><span>{formatINR(order.packaging_fee!)}</span></div>}
                {(order.delivery_fee ?? 0) > 0 && <div className="flex justify-between text-[#6B665D]"><span>Delivery</span><span>{formatINR(order.delivery_fee!)}</span></div>}
                <div className="flex justify-between pt-2 text-base font-bold text-[#171717]">
                  <span>Total</span>
                  <span>{formatINR(order.total_amount)}</span>
                </div>
              </div>

              {order.payment_status === "PENDING" && order.status !== "CANCELLED" && token && (
                <div className="mt-5 flex flex-col gap-2 rounded-xl border border-[#E8D5B0] bg-[#FBF6EC] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-semibold text-[#8A6D3B]">Payment Pending • {labelize(order.payment_method)}</div>
                    <div className="text-[11px] text-[#7D6843]">Pay at the counter or complete instant simulated Razorpay payment.</div>
                  </div>
                  <Button size="sm" onClick={payDemo} loading={paying}>
                    <CreditCard className="h-3.5 w-3.5" />
                    Pay Now (Demo Mode)
                  </Button>
                </div>
              )}
            </Card>

            {showReceipt && (
              <div className="flex flex-col items-center gap-3">
                <CustomerReceiptView order={order} />
                <Button className="no-print" size="sm" variant="secondary" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" />
                  Print Receipt
                </Button>
              </div>
            )}

            {/* Activity History */}
            <Card className="no-print p-6">
              <h2 className="text-sm font-semibold text-[#171717]">Live Timeline Log</h2>
              <div className="mt-3 space-y-2.5">
                {events.map((ev) => (
                  <div key={ev.id} className="flex items-start justify-between gap-4 border-l-2 border-[#E87932] pl-3 text-xs">
                    <div>
                      <div className="font-medium text-[#171717]">{ev.message}</div>
                      <div className="text-[10px] text-[#8A857C]">by {ev.actor_name || "System"}</div>
                    </div>
                    <span className="shrink-0 text-[10px] text-[#8A857C]">{formatDateTime(ev.created_at)}</span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Feedback & Review Form */}
            {token && (
              <Card className="no-print p-6">
                <h2 className="font-serif text-lg font-bold text-[#171717]">Rate Your Experience</h2>
                {existingReview ? (
                  <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-800">
                    <div className="font-semibold">Thank you! You rated this order {existingReview.overall_rating}/5 ★</div>
                    {existingReview.comment && <p className="mt-1">{existingReview.comment}</p>}
                  </div>
                ) : (
                  <form onSubmit={submitReview} className="mt-4 space-y-4">
                    <div>
                      <Label>Overall Rating</Label>
                      <div className="flex gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setOverallRating(n)}
                            className="p-1 cursor-pointer"
                          >
                            <Star
                              className={cn(
                                "h-6 w-6",
                                n <= overallRating ? "fill-[#E87932] text-[#E87932]" : "text-[#D4D0C8]"
                              )}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Food Quality (1–5)</Label>
                        <select
                          value={foodRating}
                          onChange={(e) => setFoodRating(Number(e.target.value))}
                          className="h-9.5 w-full rounded-lg border border-[#EAEAEA] px-3 text-xs"
                        >
                          {[5, 4, 3, 2, 1].map((v) => <option key={v} value={v}>{v} Stars</option>)}
                        </select>
                      </div>
                      <div>
                        <Label>Service Quality (1–5)</Label>
                        <select
                          value={serviceRating}
                          onChange={(e) => setServiceRating(Number(e.target.value))}
                          className="h-9.5 w-full rounded-lg border border-[#EAEAEA] px-3 text-xs"
                        >
                          {[5, 4, 3, 2, 1].map((v) => <option key={v} value={v}>{v} Stars</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <Label>Review / Complaint Details</Label>
                      <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Tell us about your food and service..." />
                    </div>
                    <div>
                      <Label>Suggestions (Optional)</Label>
                      <Textarea rows={2} value={suggestion} onChange={(e) => setSuggestion(e.target.value)} placeholder="How can we make Chatkara even better?" />
                    </div>
                    <Button type="submit" loading={submittingReview}>Submit Feedback</Button>
                  </form>
                )}
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
