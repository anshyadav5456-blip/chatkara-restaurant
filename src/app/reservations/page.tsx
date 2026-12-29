"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CalendarClock, Search, CheckCircle2 } from "lucide-react";
import { BrandLogo, Button, Card, Input, Label, Select, Textarea, StatusBadge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export default function PublicReservationsPage() {
  const [branches, setBranches] = useState<{ id: string; name: string; city: string; address: string }[]>([]);
  const [slots, setSlots] = useState<{ time: string; remaining: number; available: boolean }[]>([]);
  const [branchId, setBranchId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("20:00");
  const [partySize, setPartySize] = useState(4);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  // Lookup
  const [lookupCode, setLookupCode] = useState("");
  const [lookupResult, setLookupResult] = useState<{
    reservation_code: string;
    customer_name: string;
    party_size: number;
    reservation_date: string;
    reservation_time: string;
    status: string;
    branch_name: string;
    table_number?: string;
  } | null>(null);

  const fetchSlots = async (bId?: string, dt?: string) => {
    const qs = new URLSearchParams({ date: dt || date });
    if (bId || branchId) qs.set("branchId", bId || branchId);
    const r = await fetch(`/api/public/reservations?${qs.toString()}`);
    if (r.ok) {
      const d = await r.json();
      setBranches(d.branches || []);
      if (!branchId && d.branches?.[0]) setBranchId(d.branches[0].id);
      setSlots(d.slots || []);
    }
  };

  useEffect(() => {
    fetchSlots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const r = await fetch("/api/public/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          customerName,
          customerPhone,
          customerEmail,
          partySize,
          reservationDate: date,
          reservationTime: time,
          specialRequests,
        }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error || "Could not create reservation");
        return;
      }
      setCreatedCode(d.reservationCode);
      toast.success(`Reservation requested! Code: ${d.reservationCode}`);
      fetchSlots(branchId, date);
    } finally {
      setSubmitting(false);
    }
  };

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch(`/api/public/reservations?code=${encodeURIComponent(lookupCode)}`);
    const d = await r.json();
    if (!r.ok) {
      toast.error(d.error || "Reservation not found");
      setLookupResult(null);
      return;
    }
    setLookupResult(d.reservation);
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1] pb-16">
      <header className="border-b border-[#EAEAEA] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Link href="/"><BrandLogo /></Link>
          <div className="flex items-center gap-3 text-xs font-medium">
            <Link href="/menu" className="text-[#525252] hover:text-[#171717]">Digital Menu</Link>
            <Link href="/login" className="rounded-lg bg-[#171717] px-3 py-1.5 text-white">Staff Login</Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-6 px-4 pt-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card className="p-6 sm:p-7">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#C49A55]">
              <CalendarClock className="h-3.5 w-3.5" />
              Table Reservations
            </div>
            <h1 className="mt-1 font-serif text-3xl font-bold text-[#171717]">Reserve your table</h1>
            <p className="mt-1 text-sm text-[#6B665D]">Live slot availability synced directly to branch floor plans.</p>

            {createdCode ? (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h2 className="mt-2 font-serif text-2xl font-bold text-emerald-900">Request Received!</h2>
                <p className="mt-1 text-sm text-emerald-800">
                  Confirmation Code: <strong className="font-mono text-base">{createdCode}</strong>
                </p>
                <p className="mt-1 text-xs text-emerald-700">Our manager will confirm &amp; assign your table shortly.</p>
                <Button className="mt-5" variant="outline" onClick={() => setCreatedCode(null)}>
                  Make Another Booking
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Branch</Label>
                    <Select
                      value={branchId}
                      onChange={(e) => {
                        setBranchId(e.target.value);
                        fetchSlots(e.target.value, date);
                      }}
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name} — {b.city}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label>Number of Guests</Label>
                    <Select value={partySize} onChange={(e) => setPartySize(Number(e.target.value))}>
                      {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                        <option key={n} value={n}>{n} {n === 1 ? "Guest" : "Guests"}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Date</Label>
                  <Input
                    type="date"
                    value={date}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => {
                      setDate(e.target.value);
                      fetchSlots(branchId, e.target.value);
                    }}
                  />
                </div>

                <div>
                  <Label>Select Time Slot</Label>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {slots.map((s) => (
                      <button
                        key={s.time}
                        type="button"
                        disabled={!s.available}
                        onClick={() => setTime(s.time)}
                        className={cn(
                          "rounded-lg border px-2 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                          time === s.time
                            ? "border-[#E87932] bg-[#E87932] text-white"
                            : "border-[#EAEAEA] bg-white text-[#171717] hover:bg-[#FAF9F5]"
                        )}
                      >
                        <div>{s.time}</div>
                        <div className={cn("text-[9px] font-normal", time === s.time ? "text-white/90" : "text-[#8A857C]")}>
                          {s.remaining} left
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Full Name *</Label>
                    <Input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Aisha Sharma" />
                  </div>
                  <div>
                    <Label>Phone Number *</Label>
                    <Input required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="+91 98200 ..." />
                  </div>
                </div>
                <div>
                  <Label>Email (optional)</Label>
                  <Input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="aisha@example.com" />
                </div>
                <div>
                  <Label>Special Requests</Label>
                  <Textarea rows={2} value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} placeholder="Anniversary, Jain preference, high chair..." />
                </div>
                <Button type="submit" size="lg" className="w-full" loading={submitting}>
                  Request Table Reservation
                </Button>
              </form>
            )}
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <Card className="p-6">
            <h2 className="font-serif text-lg font-bold text-[#171717]">Check Booking Status</h2>
            <p className="mt-1 text-xs text-[#6B665D]">Enter your reservation code (try <code>RES-401</code>).</p>
            <form onSubmit={lookup} className="mt-4 flex gap-2">
              <Input value={lookupCode} onChange={(e) => setLookupCode(e.target.value)} placeholder="RES-401" />
              <Button type="submit" variant="secondary"><Search className="h-4 w-4" /></Button>
            </form>
            {lookupResult && (
              <div className="mt-4 rounded-xl border border-[#EAEAEA] bg-[#FAF9F5] p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#171717]">{lookupResult.reservation_code}</span>
                  <StatusBadge status={lookupResult.status} />
                </div>
                <div className="font-medium">{lookupResult.customer_name} • {lookupResult.party_size} guests</div>
                <div className="text-[#6B665D]">{lookupResult.branch_name}</div>
                <div className="text-[#6B665D]">{lookupResult.reservation_date} at {lookupResult.reservation_time}</div>
                {lookupResult.table_number && <div className="font-semibold text-[#E87932]">Assigned: Table {lookupResult.table_number}</div>}
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <img src="/images/hero-chatkara.jpg" alt="Chatkara dining room" className="aspect-[16/10] w-full object-cover" />
            <div className="p-5">
              <div className="text-xs font-semibold uppercase tracking-widest text-[#C49A55]">Hospitality Promise</div>
              <p className="mt-1 text-xs leading-relaxed text-[#525252]">
                Tables are held for 15 minutes past reservation time. For groups larger than 12 guests, call our flagship desk directly.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
