"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCheck } from "lucide-react";
import { Badge, Button, Card, PageHeader } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default function NotificationsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    const r = await fetch("/api/notifications");
    if (r.ok) {
      const d = await r.json();
      setItems(d.notifications || []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markAll = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    load();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Notifications Center"
        subtitle="Centralized real-time alerts for orders, kitchen, payments, reservations, inventory & complaints."
        actions={
          <Button size="sm" variant="outline" onClick={markAll}>
            <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
          </Button>
        }
      />

      <Card className="divide-y divide-[#F3F1EB]">
        {items.map((n) => (
          <div key={n.id} className={`flex flex-wrap items-start justify-between gap-3 p-4 ${n.is_read === 0 ? "bg-[#FDF7F2]" : ""}`}>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge tone={n.severity === "ERROR" ? "error" : n.severity === "WARNING" ? "warning" : n.severity === "SUCCESS" ? "success" : "info"}>
                  {n.category}
                </Badge>
                <span className="text-sm font-semibold text-[#171717]">{n.title}</span>
              </div>
              <p className="text-xs text-[#525252]">{n.message}</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#8A857C]">
              <span>{formatDateTime(n.created_at)}</span>
              {n.link_url && (
                <Link href={n.link_url} className="font-semibold text-[#E87932] hover:underline">Open →</Link>
              )}
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
