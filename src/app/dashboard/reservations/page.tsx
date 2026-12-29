"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ExternalLink } from "lucide-react";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui/primitives";

interface ReservationRow {
  id: string;
  reservation_code: string;
  customer_name: string;
  customer_phone: string;
  party_size: number;
  reservation_date: string;
  reservation_time: string;
  special_requests: string | null;
  status: string;
  table_id: string | null;
  table_number: string | null;
  branch_name: string;
}

export default function ReservationsAdminPage() {
  const [rows, setRows] = useState<ReservationRow[]>([]);
  const [tables, setTables] = useState<{ id: string; table_number: string; label: string; capacity: number }[]>([]);

  const load = async () => {
    const [rRes, tRes] = await Promise.all([fetch("/api/reservations"), fetch("/api/tables")]);
    if (rRes.ok) {
      const d = await rRes.json();
      setRows(d.reservations || []);
    }
    if (tRes.ok) {
      const td = await tRes.json();
      setTables(td.tables || []);
    }
  };

  useEffect(() => {
    load();
    const onSse = () => load();
    window.addEventListener("chatkara-sse", onSse);
    return () => window.removeEventListener("chatkara-sse", onSse);
  }, []);

  const update = async (id: string, body: Record<string, unknown>) => {
    const r = await fetch(`/api/reservations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Update failed");
    toast.success("Reservation updated");
    load();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Table Reservations"
        subtitle="Approve bookings, assign tables with overlap prevention & sync live floor plan status."
        actions={
          <Link href="/reservations" target="_blank" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium hover:bg-[#F8F6F1]">
            <ExternalLink className="h-3.5 w-3.5" /> Public Booking Portal
          </Link>
        }
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase tracking-wider text-[#6B665D]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Party</th>
                <th className="px-4 py-3">Table Assign</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Workflow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#FAF9F5]">
                  <td className="px-4 py-3 font-mono font-bold">{r.reservation_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{r.customer_name}</div>
                    <div className="text-[10px] text-[#6B665D]">{r.customer_phone}</div>
                    {r.special_requests && <div className="text-[10px] italic text-[#C85A17]">{r.special_requests}</div>}
                  </td>
                  <td className="px-4 py-3 text-[#6B665D]">{r.branch_name}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.reservation_date} • <strong>{r.reservation_time}</strong></td>
                  <td className="px-4 py-3">{r.party_size} guests</td>
                  <td className="px-4 py-3">
                    <select
                      value={r.table_id || ""}
                      onChange={(e) => update(r.id, { tableId: e.target.value || null })}
                      className="h-8 rounded-lg border border-[#EAEAEA] bg-white px-2 text-[11px]"
                    >
                      <option value="">Unassigned</option>
                      {tables.map((t) => (
                        <option key={t.id} value={t.id}>{t.label} ({t.capacity}p)</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    {r.status === "PENDING" && (
                      <>
                        <Button size="sm" onClick={() => update(r.id, { status: "CONFIRMED" })}>Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => update(r.id, { status: "CANCELLED" })}>Reject</Button>
                      </>
                    )}
                    {r.status === "CONFIRMED" && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => update(r.id, { status: "SEATED" })}>Seat Guest</Button>
                        <Button size="sm" variant="ghost" onClick={() => update(r.id, { status: "NO_SHOW" })}>No Show</Button>
                      </>
                    )}
                    {r.status === "SEATED" && (
                      <Button size="sm" variant="outline" onClick={() => update(r.id, { status: "COMPLETED" })}>Complete</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
