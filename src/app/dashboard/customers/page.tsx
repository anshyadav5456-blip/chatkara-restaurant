"use client";

import React, { useEffect, useState } from "react";
import { Award, Download, Search, Plus } from "lucide-react";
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
  Badge,
} from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function CustomersLoyaltyPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [customers, setCustomers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [txns, setTxns] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [tier, setTier] = useState("ALL");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [loyModal, setLoyModal] = useState<any>(null);
  const [pts, setPts] = useState("50");
  const [txnType, setTxnType] = useState<"BONUS" | "REDEEM" | "ADJUST">("BONUS");
  const [desc, setDesc] = useState("Loyalty appreciation bonus");
  const [addCusOpen, setAddCusOpen] = useState(false);
  const [cusForm, setCusForm] = useState({ name: "", phone: "", email: "", address: "" });

  const load = async () => {
    const qs = new URLSearchParams({ tier });
    if (search.trim()) qs.set("search", search.trim());
    const r = await fetch(`/api/customers?${qs.toString()}`);
    if (r.ok) {
      const d = await r.json();
      setCustomers(d.customers || []);
      setTxns(d.loyaltyTxns || []);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier]);

  const submitLoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loyModal) return;
    const r = await fetch("/api/customers/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId: loyModal.id, txnType, points: Number(pts), description: desc }),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Failed to update points");
    toast.success(`Points updated! New balance: ${d.newBalance} (${d.newTier})`);
    setLoyModal(null);
    load();
  };

  const addCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cusForm),
    });
    if (r.ok) {
      toast.success("Customer profile added");
      setAddCusOpen(false);
      load();
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Customers & Loyalty Rewards"
        subtitle="Guest profiles, visit frequency, Regular → Platinum tiers & duplicate-safe points ledger."
        actions={
          <>
            <a href="/api/analytics/export?type=customers" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium">
              <Download className="h-3.5 w-3.5" /> CSV
            </a>
            <Button size="sm" onClick={() => setAddCusOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Guest
            </Button>
          </>
        }
      />

      <Card className="p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A958C]" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} placeholder="Search guest name, phone, email..." className="pl-9" />
        </div>
        <Select className="w-40" value={tier} onChange={(e) => setTier(e.target.value)}>
          <option value="ALL">All Tiers</option>
          <option value="PLATINUM">Platinum (2000+)</option>
          <option value="GOLD">Gold (800+)</option>
          <option value="SILVER">Silver (300+)</option>
          <option value="REGULAR">Regular</option>
        </Select>
        <Button size="sm" variant="secondary" onClick={load}>Filter</Button>
      </Card>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="overflow-hidden lg:col-span-8">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
                <tr><th className="px-4 py-3">Guest</th><th className="px-4 py-3">Orders</th><th className="px-4 py-3">Total Spent</th><th className="px-4 py-3">Points</th><th className="px-4 py-3">Tier</th><th className="px-4 py-3 text-right">Rewards</th></tr>
              </thead>
              <tbody className="divide-y divide-[#F3F1EB]">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF9F5]">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{c.name}</div>
                      <div className="text-[10px] text-[#6B665D]">{c.phone}</div>
                    </td>
                    <td className="px-4 py-3">{c.total_orders}</td>
                    <td className="px-4 py-3 font-semibold">{formatINR(c.total_spent)}</td>
                    <td className="px-4 py-3 font-mono font-bold text-[#C85A17]">{c.points_balance}</td>
                    <td className="px-4 py-3"><StatusBadge status={c.tier} /></td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => setLoyModal(c)}>
                        <Award className="h-3.5 w-3.5 text-[#C49A55]" /> Points
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-4">
          <h2 className="mb-3 text-sm font-semibold">Recent Points Ledger</h2>
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
            {txns.map((t) => (
              <div key={t.id} className="flex items-start justify-between gap-2 border-b border-[#F3F1EB] pb-2 text-xs">
                <div>
                  <div className="font-semibold">{t.customer_name}</div>
                  <div className="text-[10px] text-[#6B665D]">{t.description}</div>
                  <div className="text-[9px] text-[#9A958C]">{formatDateTime(t.created_at)}</div>
                </div>
                <Badge tone={t.points > 0 ? "success" : "warning"}>{t.points > 0 ? `+${t.points}` : t.points} pts</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal open={Boolean(loyModal)} onClose={() => setLoyModal(null)} title={`Loyalty Points — ${loyModal?.name || ""}`}>
        <form onSubmit={submitLoyalty} className="space-y-4">
          <div className="text-xs text-[#6B665D]">Current Balance: <strong>{loyModal?.points_balance} pts</strong></div>
          <Select value={txnType} onChange={(e) => setTxnType(e.target.value as typeof txnType)}>
            <option value="BONUS">Award Bonus Points (+)</option>
            <option value="REDEEM">Redeem Points (-)</option>
          </Select>
          <div><Label>Points</Label><Input type="number" min={1} required value={pts} onChange={(e) => setPts(e.target.value)} /></div>
          <div><Label>Reason</Label><Input required value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
          <Button type="submit" className="w-full">Update Points Balance</Button>
        </form>
      </Modal>

      <Modal open={addCusOpen} onClose={() => setAddCusOpen(false)} title="Add Customer Profile">
        <form onSubmit={addCustomer} className="space-y-3">
          <div><Label>Full Name *</Label><Input required value={cusForm.name} onChange={(e) => setCusForm({ ...cusForm, name: e.target.value })} /></div>
          <div><Label>Phone *</Label><Input required value={cusForm.phone} onChange={(e) => setCusForm({ ...cusForm, phone: e.target.value })} /></div>
          <div><Label>Email</Label><Input type="email" value={cusForm.email} onChange={(e) => setCusForm({ ...cusForm, email: e.target.value })} /></div>
          <div><Label>Address</Label><Input value={cusForm.address} onChange={(e) => setCusForm({ ...cusForm, address: e.target.value })} /></div>
          <Button type="submit" className="w-full">Create Profile</Button>
        </form>
      </Modal>
    </div>
  );
}
