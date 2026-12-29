"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Bike, Package, ExternalLink } from "lucide-react";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function DeliveryTakeawayPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [deliveries, setDeliveries] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [drivers, setDrivers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [takeaways, setTakeaways] = useState<any[]>([]);

  const load = async () => {
    const r = await fetch("/api/deliveries");
    if (r.ok) {
      const d = await r.json();
      setDeliveries(d.deliveries || []);
      setDrivers(d.drivers || []);
      setTakeaways(d.takeaways || []);
    }
  };

  useEffect(() => {
    load();
    const onSse = () => load();
    window.addEventListener("chatkara-sse", onSse);
    return () => window.removeEventListener("chatkara-sse", onSse);
  }, []);

  const assignDriver = async (deliveryId: string, driverId: string) => {
    const r = await fetch("/api/deliveries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliveryId, driverId }),
    });
    if (r.ok) {
      toast.success("Delivery partner assigned & notified");
      load();
    }
  };

  const setDelStatus = async (deliveryId: string, status: string) => {
    const r = await fetch("/api/deliveries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliveryId, status }),
    });
    if (r.ok) {
      toast.success(`Delivery updated to ${status.replace(/_/g, " ")}`);
      load();
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Takeaway & Delivery Dispatch"
        subtitle="Manage pickup counters, assign riders & track live delivery fulfillment."
        actions={
          <Link href="/delivery" target="_blank" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium hover:bg-[#F8F6F1]">
            <ExternalLink className="h-3.5 w-3.5" /> Rider Portal View
          </Link>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#EAEAEA] px-5 py-3.5">
          <Bike className="h-4 w-4 text-[#E87932]" />
          <h2 className="text-sm font-semibold">Delivery Orders ({deliveries.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer / Address</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Assigned Rider</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Dispatch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {deliveries.map((d) => (
                <tr key={d.id} className="hover:bg-[#FAF9F5]">
                  <td className="px-4 py-3 font-mono font-bold">{d.order_number}</td>
                  <td className="px-4 py-3 max-w-[260px]">
                    <div className="font-medium">{d.customer_name} • {d.contact_phone}</div>
                    <div className="truncate text-[11px] text-[#6B665D]">{d.address}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{formatINR(d.total_amount)}</div>
                    <div className="text-[10px] text-[#8A857C]">Fee {formatINR(d.delivery_fee)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={d.driver_id || ""}
                      onChange={(e) => assignDriver(d.id, e.target.value)}
                      className="h-8 rounded-lg border border-[#EAEAEA] bg-white px-2 text-[11px]"
                    >
                      <option value="">Assign Rider...</option>
                      {drivers.map((dr) => <option key={dr.id} value={dr.id}>{dr.full_name}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                  <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                    {d.status !== "OUT_FOR_DELIVERY" && d.status !== "DELIVERED" && (
                      <Button size="sm" variant="secondary" onClick={() => setDelStatus(d.id, "OUT_FOR_DELIVERY")}>
                        Dispatch
                      </Button>
                    )}
                    {d.status !== "DELIVERED" && (
                      <Button size="sm" onClick={() => setDelStatus(d.id, "DELIVERED")}>Delivered</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#EAEAEA] px-5 py-3.5">
          <Package className="h-4 w-4 text-[#C49A55]" />
          <h2 className="text-sm font-semibold">Takeaway Pickup Queue ({takeaways.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {takeaways.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-mono font-bold">{t.order_number}</td>
                  <td className="px-4 py-3">{t.customer_name || "Guest"} {t.customer_phone ? `• ${t.customer_phone}` : ""}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(t.total_amount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={t.payment_status} /></td>
                  <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                  <td className="px-4 py-3 text-[#6B665D]">{formatDateTime(t.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
