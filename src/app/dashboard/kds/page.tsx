"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChefHat,
  Volume2,
  VolumeX,
  Printer,
  Clock,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  BellRing,
  HandPlatter,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Modal, Button } from "@/components/ui/primitives";
import { KitchenTicketView, type PrintableOrderData } from "@/components/print/PrintableDocs";
import { cn, formatDateTime, labelize } from "@/lib/utils";

interface KdsItem {
  id: string;
  item_name: string;
  variant_name?: string | null;
  addons_json: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  instructions?: string | null;
  prep_status: "PENDING" | "PREPARING" | "READY";
}

interface KdsOrder extends PrintableOrderData {
  id: string;
  status: string;
  priority: "NORMAL" | "HIGH" | "URGENT";
  waiter_name?: string | null;
  collected_at?: string | null;
  collected_by?: string | null;
  served_at?: string | null;
  items: KdsItem[];
}

const DEFAULT_WAITERS = ["Rahul", "Priya", "Suresh", "Amit", "Neha"];

function playKitchenBell(volume = 0.7): boolean {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    const vol = Math.max(0.01, Math.min(1, volume)) * 0.25;

    // Pleasant crisp two-tone hospitality chime (G5 -> C6)
    const freqs = [784, 1046.5];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = f;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(vol, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
    return true;
  } catch {
    return false;
  }
}

export default function DarkKdsPage() {
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [filter, setFilter] = useState("ACTIVE");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [volume, setVolume] = useState(0.75);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [flashAlert, setFlashAlert] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [kotOrder, setKotOrder] = useState<KdsOrder | null>(null);
  const [waiterInputs, setWaiterInputs] = useState<Record<string, string>>({});
  const knownIdsRef = useRef<Set<string>>(new Set());
  const soundRef = useRef(soundEnabled);
  const volumeRef = useRef(volume);
  soundRef.current = soundEnabled;
  volumeRef.current = volume;

  const load = async (isSse = false) => {
    const statusQuery =
      filter === "ACTIVE"
        ? "NEW,ACCEPTED,PREPARING,READY,COLLECTED"
        : filter;
    const r = await fetch(`/api/orders?status=${statusQuery}&limit=80`);
    if (r.ok) {
      const d = await r.json();
      const list: KdsOrder[] = d.orders || [];

      if (isSse) {
        const newcomer = list.find((o) => !knownIdsRef.current.has(o.id) && o.status === "NEW");
        if (newcomer) {
          setFlashAlert(`NEW ORDER ${newcomer.order_number}${newcomer.table_number ? ` — TABLE ${newcomer.table_number}` : ""}`);
          setTimeout(() => setFlashAlert(null), 5000);
          if (soundRef.current) {
            playKitchenBell(volumeRef.current);
          }
        }
      }
      knownIdsRef.current = new Set(list.map((o) => o.id));
      setOrders(list);
    }
  };

  useEffect(() => {
    load(false);
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    const onSse = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.type === "order.created") {
        setFlashAlert(`NEW ORDER ${detail.orderNumber || ""}${detail.payload?.tableNumber ? ` — TABLE ${detail.payload.tableNumber}` : ""}`);
        setTimeout(() => setFlashAlert(null), 5000);
        if (soundRef.current) playKitchenBell(volumeRef.current);
      }
      load(true);
    };
    window.addEventListener("chatkara-sse", onSse);
    window.addEventListener("chatkara-branch-change", () => load(false));
    return () => {
      clearInterval(timer);
      window.removeEventListener("chatkara-sse", onSse);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const updateOrder = async (orderId: string, body: Record<string, unknown>, okMsg?: string) => {
    const r = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await r.json();
    if (!r.ok) {
      toast.error(d.error || "Update failed");
      return;
    }
    if (okMsg) toast.success(okMsg);
    load(false);
  };

  const toggleItem = async (orderId: string, item: KdsItem) => {
    const next =
      item.prep_status === "PENDING"
        ? "PREPARING"
        : item.prep_status === "PREPARING"
        ? "READY"
        : "PENDING";
    const r = await fetch(`/api/orders/${orderId}/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prepStatus: next }),
    });
    if (r.ok) load(false);
  };

  const openKot = async (order: KdsOrder) => {
    await fetch(`/api/orders/${order.id}/print`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ printType: "KOT" }),
    });
    setKotOrder(order);
  };

  const testSound = () => {
    setAudioUnlocked(true);
    const ok = playKitchenBell(volume);
    if (ok) toast.success("Kitchen alert chime played");
    else toast.warning("Audio unavailable in this browser — visual alert banner active.");
  };

  const elapsed = (iso: string) => {
    const sec = Math.max(0, Math.floor((nowTick - new Date(iso).getTime()) / 1000));
    const min = Math.floor(sec / 60);
    const rem = sec % 60;
    return { min, text: `${String(min).padStart(2, "0")}:${String(rem).padStart(2, "0")}` };
  };

  const prepOrders = orders.filter((o) => ["NEW", "ACCEPTED", "PREPARING"].includes(o.status));
  const pickupOrders = orders.filter((o) => ["READY", "COLLECTED"].includes(o.status));
  const historyOrders = orders.filter((o) => ["SERVED", "DELIVERED", "COMPLETED"].includes(o.status));

  const renderTicketCard = (order: KdsOrder, isPickupZone = false) => {
    const t = elapsed(order.created_at);
    const isDelayed = t.min >= 18 && !["READY", "COLLECTED", "SERVED", "COMPLETED"].includes(order.status);
    const assignedWaiter = waiterInputs[order.id] ?? order.waiter_name ?? DEFAULT_WAITERS[0];

    return (
      <div
        key={order.id}
        className={cn(
          "flex flex-col overflow-hidden rounded-2xl border-2 bg-[#1A1A1A] text-[#F8F6F1] shadow-lg transition-all",
          isPickupZone
            ? order.status === "COLLECTED"
              ? "border-sky-500/80"
              : "border-emerald-500"
            : isDelayed
            ? "border-red-500"
            : order.status === "NEW"
            ? "border-[#E87932]"
            : "border-white/15"
        )}
      >
        {/* High-Contrast Header with LARGE Table Number */}
        <div
          className={cn(
            "flex items-center justify-between px-4 py-3",
            isPickupZone
              ? order.status === "COLLECTED"
                ? "bg-sky-700"
                : "bg-emerald-700"
              : isDelayed
              ? "bg-red-700"
              : order.status === "NEW"
              ? "bg-[#E87932]"
              : "bg-[#262626]"
          )}
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-90">
              {labelize(order.order_type)}
            </div>
            <div className="font-serif text-2xl font-bold leading-none tracking-tight">
              {order.table_number ? `TABLE ${order.table_number}` : order.order_number}
            </div>
            <div className="mt-1 font-mono text-[11px] opacity-90">
              #{order.order_number} • {formatDateTime(order.created_at)}
            </div>
          </div>
          <div className="text-right">
            <div className="inline-flex items-center gap-1 rounded-xl bg-black/35 px-2.5 py-1.5 font-mono text-sm font-bold">
              {isDelayed ? <AlertTriangle className="h-4 w-4 text-yellow-300" /> : <Clock className="h-4 w-4" />}
              {t.text}
            </div>
            {isDelayed && <div className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-yellow-200">DELAYED</div>}
          </div>
        </div>

        {/* Status & Priority */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#141414] px-4 py-2 text-[10px]">
          <span className="font-bold uppercase tracking-wider text-[#C49A55]">
            {order.status === "READY" ? "READY FOR PICKUP" : order.status.replace(/_/g, " ")}
          </span>
          {!isPickupZone && (
            <div className="flex gap-1">
              {(["NORMAL", "HIGH", "URGENT"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => updateOrder(order.id, { priority: p })}
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[9px] font-bold uppercase cursor-pointer",
                    order.priority === p
                      ? p === "URGENT"
                        ? "bg-red-600 text-white"
                        : p === "HIGH"
                        ? "bg-amber-500 text-black"
                        : "bg-white text-black"
                      : "bg-white/10 text-neutral-400 hover:bg-white/20"
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Item List */}
        <div className="flex-1 space-y-2 p-4">
          {order.items.map((item) => {
            const addons = (() => {
              try { return JSON.parse(item.addons_json || "[]") as { name: string }[]; } catch { return []; }
            })();
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleItem(order.id, item)}
                className={cn(
                  "w-full rounded-xl border p-3 text-left transition-colors cursor-pointer",
                  item.prep_status === "READY"
                    ? "border-emerald-500/40 bg-emerald-950/50"
                    : item.prep_status === "PREPARING"
                    ? "border-amber-500/40 bg-amber-950/40"
                    : "border-white/10 bg-[#242424] hover:bg-[#2C2C2C]"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-bold leading-snug text-white">
                    <span className="mr-2 text-[#E87932]">{item.quantity}×</span>
                    <span className={item.prep_status === "READY" ? "line-through opacity-75" : ""}>
                      {item.item_name}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase",
                      item.prep_status === "READY"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : item.prep_status === "PREPARING"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-white/10 text-neutral-300"
                    )}
                  >
                    {item.prep_status}
                  </span>
                </div>
                {item.variant_name && <div className="mt-0.5 text-[11px] text-neutral-300">Variant: {item.variant_name}</div>}
                {addons.length > 0 && <div className="text-[11px] text-neutral-400">+ {addons.map((a) => a.name).join(", ")}</div>}
                {item.instructions && (
                  <div className="mt-1.5 rounded-lg bg-[#E87932]/20 px-2.5 py-1 text-[11px] font-semibold text-[#FDBA74]">
                    ★ Note: {item.instructions}
                  </div>
                )}
              </button>
            );
          })}
          {order.notes && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
              Order Note: {order.notes}
            </div>
          )}

          {/* Waiter Handoff Panel inside Ready/Collected Zone */}
          {isPickupZone && (
            <div className="mt-3 space-y-2 rounded-xl border border-white/15 bg-[#121212] p-3">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#C49A55]">
                <span className="inline-flex items-center gap-1"><HandPlatter className="h-3.5 w-3.5" /> Waiter Handoff</span>
                {order.waiter_name && <span className="text-emerald-300">{order.waiter_name}</span>}
              </div>
              {order.status === "READY" && (
                <select
                  value={assignedWaiter}
                  onChange={(e) => setWaiterInputs((p) => ({ ...p, [order.id]: e.target.value }))}
                  className="h-9 w-full rounded-lg border border-white/15 bg-[#1E1E1E] px-2.5 text-xs text-white"
                >
                  {DEFAULT_WAITERS.map((w) => <option key={w} value={w}>Assign Waiter: {w}</option>)}
                </select>
              )}
              {order.collected_at && (
                <div className="text-[10px] text-sky-300">
                  Collected: {formatDateTime(order.collected_at)}{order.waiter_name ? ` by ${order.waiter_name}` : ""}
                </div>
              )}
              {order.served_at && (
                <div className="text-[10px] text-emerald-300">
                  Served: {formatDateTime(order.served_at)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tablet Touch Actions */}
        <div className="flex items-center gap-2 border-t border-white/10 bg-[#141414] p-3">
          <button
            onClick={() => openKot(order)}
            title="Print KOT"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
          </button>

          {order.status === "NEW" && (
            <button
              onClick={() => updateOrder(order.id, { status: "ACCEPTED" }, `Accepted ${order.order_number}`)}
              className="h-10 flex-1 rounded-xl bg-[#E87932] text-xs font-bold uppercase tracking-wide text-white hover:bg-[#D46722] cursor-pointer"
            >
              Accept Order
            </button>
          )}
          {order.status === "ACCEPTED" && (
            <button
              onClick={() => updateOrder(order.id, { status: "PREPARING" }, `Started preparing ${order.order_number}`)}
              className="h-10 flex-1 rounded-xl bg-amber-500 text-xs font-bold uppercase tracking-wide text-black hover:bg-amber-400 cursor-pointer"
            >
              Start Preparing
            </button>
          )}
          {order.status === "PREPARING" && (
            <button
              onClick={() => updateOrder(order.id, { status: "READY" }, `${order.order_number} moved to Ready for Pickup!`)}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-bold uppercase tracking-wide text-white hover:bg-emerald-500 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Ready for Pickup
            </button>
          )}
          {order.status === "READY" && (
            <button
              onClick={() =>
                updateOrder(
                  order.id,
                  { status: "COLLECTED", waiterName: assignedWaiter },
                  `Collected by ${assignedWaiter} for ${order.table_number ? `Table ${order.table_number}` : order.order_number}`
                )
              }
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 text-xs font-bold uppercase tracking-wide text-white hover:bg-sky-500 cursor-pointer"
            >
              <UserCheck className="h-4 w-4" />
              Mark Collected
            </button>
          )}
          {order.status === "COLLECTED" && (
            <button
              onClick={() =>
                updateOrder(
                  order.id,
                  { status: "SERVED", waiterName: order.waiter_name || assignedWaiter },
                  `Delivered & Served ${order.table_number ? `Table ${order.table_number}` : order.order_number}!`
                )
              }
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-bold uppercase tracking-wide text-white hover:bg-emerald-500 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Mark Served
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] rounded-2xl bg-[#111111] p-4 sm:p-6 text-[#F8F6F1] space-y-6">
      {/* Dark KDS Top Bar */}
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#C49A55]">
            <ChefHat className="h-4 w-4 text-[#E87932]" />
            Kitchen Display &amp; Waiter Handoff
          </div>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-white">
            Live Kitchen Command
          </h1>
          <p className="text-xs text-neutral-400">
            NEW → ACCEPTED → PREPARING → READY FOR PICKUP → COLLECTED → SERVED
          </p>
        </div>

        {/* Sound & Volume Control Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) {
                setAudioUnlocked(true);
                playKitchenBell(volume);
              }
            }}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold cursor-pointer",
              soundEnabled ? "bg-[#E87932] text-white" : "border border-white/15 bg-white/5 text-neutral-300"
            )}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {soundEnabled ? "Alert On" : "Muted"}
          </button>

          <label className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 text-[11px] text-neutral-300">
            <span>Vol</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-20 accent-[#E87932]"
            />
          </label>

          <button
            onClick={testSound}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#C49A55]/40 bg-[#C49A55]/15 px-3 text-xs font-semibold text-[#E8D5B0] hover:bg-[#C49A55]/25 cursor-pointer"
          >
            <BellRing className="h-3.5 w-3.5" />
            Test Sound
          </button>

          <button
            onClick={() => load(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Autoplay hint / Incoming visual alert banner */}
      {flashAlert && (
        <div className="flex items-center justify-between rounded-xl border border-[#E87932] bg-[#E87932]/20 px-4 py-3 text-sm font-bold text-[#FDBA74] animate-pulse">
          <span className="inline-flex items-center gap-2"><BellRing className="h-4 w-4" /> {flashAlert}</span>
          <span className="text-[11px] uppercase tracking-wider">Incoming Ticket</span>
        </div>
      )}
      {!audioUnlocked && soundEnabled && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[11px] text-neutral-300">
          <span>Browser autoplay policy requires one tap to unlock kitchen chime sound alerts.</span>
          <button onClick={testSound} className="font-bold text-[#E87932] hover:underline cursor-pointer">
            Tap to enable sound →
          </button>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "ACTIVE", label: `Live Queue (${prepOrders.length + pickupOrders.length})` },
          { key: "NEW", label: "New" },
          { key: "PREPARING", label: "Preparing" },
          { key: "READY,COLLECTED", label: `Ready / Handoff (${pickupOrders.length})` },
          { key: "SERVED,COMPLETED", label: "Served History" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer transition-colors",
              filter === tab.key ? "bg-[#E87932] text-white" : "bg-white/10 text-neutral-300 hover:bg-white/15"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* DEDICATED READY FOR PICKUP / WAITER HANDOFF SECTION */}
      {pickupOrders.length > 0 && filter !== "SERVED,COMPLETED" && (
        <section className="space-y-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/20 p-4">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-300">
              <HandPlatter className="h-4 w-4" />
              Ready for Pickup &amp; Waiter Table Handoff ({pickupOrders.length})
            </h2>
            <span className="text-[11px] text-emerald-200/80">Verify table number before marking collected</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pickupOrders.map((o) => renderTicketCard(o, true))}
          </div>
        </section>
      )}

      {/* KITCHEN PREPARATION QUEUE */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-neutral-400">
          {filter === "SERVED,COMPLETED" ? "Served Order History" : `Kitchen Prep Queue (${prepOrders.length})`}
        </h2>
        {(filter === "SERVED,COMPLETED" ? historyOrders : prepOrders).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/5 p-12 text-center text-sm text-neutral-400">
            No tickets in this queue right now. Incoming QR orders will appear instantly.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {(filter === "SERVED,COMPLETED" ? historyOrders : prepOrders).map((o) => renderTicketCard(o, false))}
          </div>
        )}
      </section>

      <Modal open={Boolean(kotOrder)} onClose={() => setKotOrder(null)} title="Print Kitchen Order Ticket">
        {kotOrder && (
          <div className="flex flex-col items-center gap-4">
            <KitchenTicketView order={kotOrder} />
            <Button className="no-print" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print KOT (80mm)
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
