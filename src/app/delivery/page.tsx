"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bike, MapPin, Phone, CheckCircle2, LogOut, Navigation } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo, Button, Card, StatusBadge, EmptyState } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

interface DeliveryRow {
  id: string;
  order_number: string;
  customer_name: string;
  contact_phone: string;
  address: string;
  instructions?: string;
  status: string;
  order_status: string;
  total_amount: number;
  payment_status: string;
  payment_method: string;
}

export default function DeliveryPartnerPortal() {
  const router = useRouter();
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/deliveries");
    if (r.status === 401 || r.status === 403) {
      setUnauth(true);
      setLoading(false);
      return;
    }
    const d = await r.json();
    setDeliveries(d.deliveries || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const es = new EventSource("/api/sse");
    es.addEventListener("update", () => load());
    return () => es.close();
  }, []);

  const updateStatus = async (deliveryId: string, status: "OUT_FOR_DELIVERY" | "DELIVERED") => {
    const r = await fetch("/api/deliveries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliveryId, status }),
    });
    if (r.ok) {
      toast.success(status === "OUT_FOR_DELIVERY" ? "Marked Out for Delivery!" : "Delivery Completed!");
      load();
    } else {
      toast.error("Failed to update delivery status");
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1] pb-12">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#EAEAEA] bg-[#171717] px-4 text-white">
        <div className="flex items-center gap-2.5">
          <Bike className="h-5 w-5 text-[#E87932]" />
          <span className="font-serif text-base font-bold">Chatkara Rider Portal</span>
        </div>
        <button onClick={logout} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20 cursor-pointer">
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </header>

      <div className="mx-auto max-w-2xl px-4 pt-6 space-y-4">
        {unauth ? (
          <Card className="p-8 text-center">
            <BrandLogo />
            <h1 className="mt-5 font-serif text-xl font-bold">Rider Login Required</h1>
            <p className="mt-1 text-xs text-[#6B665D]">Sign in with your delivery partner account (<code>delivery@chatkara.in</code>).</p>
            <Link href="/login" className="mt-5 inline-flex rounded-xl bg-[#E87932] px-5 py-2.5 text-sm font-semibold text-white">
              Go to Login
            </Link>
          </Card>
        ) : loading ? (
          <div className="py-10 text-center text-sm text-[#6B665D]">Loading assigned deliveries...</div>
        ) : deliveries.length === 0 ? (
          <EmptyState icon={Bike} title="No Assigned Deliveries" description="New delivery dispatches will appear here automatically." />
        ) : (
          deliveries.map((d) => (
            <Card key={d.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-mono text-sm font-bold text-[#171717]">{d.order_number}</div>
                  <div className="text-xs text-[#6B665D]">{d.customer_name} • {formatINR(d.total_amount)} ({d.payment_status})</div>
                </div>
                <StatusBadge status={d.status} />
              </div>
              <div className="space-y-1.5 text-xs text-[#525252] bg-[#FAF9F5] rounded-xl p-3">
                <div className="flex items-start gap-2"><MapPin className="h-3.5 w-3.5 mt-0.5 text-[#E87932] shrink-0" /><span>{d.address}</span></div>
                <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-[#171717] shrink-0" /><span>{d.contact_phone}</span></div>
                {d.instructions && <div className="italic text-[#C85A17]">Note: {d.instructions}</div>}
              </div>
              {d.status !== "DELIVERED" && (
                <div className="flex gap-2">
                  {d.status !== "OUT_FOR_DELIVERY" && (
                    <Button className="flex-1" variant="secondary" onClick={() => updateStatus(d.id, "OUT_FOR_DELIVERY")}>
                      <Navigation className="h-4 w-4" />
                      Start Delivery
                    </Button>
                  )}
                  <Button className="flex-1" onClick={() => updateStatus(d.id, "DELIVERED")}>
                    <CheckCircle2 className="h-4 w-4" />
                    Mark Delivered
                  </Button>
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
