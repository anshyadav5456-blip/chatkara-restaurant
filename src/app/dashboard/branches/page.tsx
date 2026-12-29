"use client";

import React, { useEffect, useState } from "react";
import { Plus, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, Input, Label, Modal, PageHeader } from "@/components/ui/primitives";
import { BranchComparisonChart } from "@/components/charts/AnalyticsCharts";
import { formatINR } from "@/lib/utils";

export default function MultiBranchPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [branches, setBranches] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [comparison, setComparison] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", address: "", city: "", phone: "", openingHours: "11:30 - 23:30" });

  const load = async () => {
    const r = await fetch("/api/branches");
    if (r.ok) {
      const d = await r.json();
      setBranches(d.branches || []);
      setComparison(d.comparison || []);
    }
  };

  useEffect(() => { load(); }, []);

  const addBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Could not create branch");
    toast.success("Branch launched!");
    setOpen(false);
    load();
  };

  const toggleBranch = async (id: string, current: number) => {
    await fetch("/api/branches", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: current === 0 }),
    });
    toast.success("Branch status updated");
    load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Multi-Branch Management"
        subtitle="Manage locations, compare revenue vs operating expenses & enforce SaaS branch limits."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Add Branch
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {branches.map((b) => {
          const stats = comparison.find((c) => c.id === b.id);
          return (
            <Card key={b.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-mono text-[10px] text-[#C49A55] font-bold">{b.code}</div>
                  <h3 className="font-serif text-lg font-bold text-[#171717]">{b.name}</h3>
                </div>
                <Badge tone={b.is_active ? "success" : "error"}>{b.is_active ? "Active" : "Paused"}</Badge>
              </div>
              <div className="flex items-start gap-1.5 text-xs text-[#6B665D]">
                <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>{b.address}, {b.city}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF9F5] p-3 text-center text-xs">
                <div><div className="font-bold">{b.table_count}</div><div className="text-[10px] text-[#6B665D]">Tables</div></div>
                <div><div className="font-bold">{b.staff_count}</div><div className="text-[10px] text-[#6B665D]">Staff</div></div>
                <div><div className="font-bold text-[#E87932]">{formatINR(stats?.revenue || 0)}</div><div className="text-[10px] text-[#6B665D]">30d Sales</div></div>
              </div>
              {!b.is_flagship && (
                <Button size="sm" variant="outline" className="w-full" onClick={() => toggleBranch(b.id, b.is_active)}>
                  {b.is_active ? "Pause Branch" : "Activate Branch"}
                </Button>
              )}
            </Card>
          );
        })}
      </div>

      {comparison.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">30-Day Revenue vs Expenses Comparison</h2>
          <BranchComparisonChart data={comparison} />
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create New Branch">
        <form onSubmit={addBranch} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Branch Code *</Label><Input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="PUN-KP" /></div>
            <div><Label>City *</Label><Input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Pune" /></div>
          </div>
          <div><Label>Branch Name *</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Koregaon Park" /></div>
          <div><Label>Address *</Label><Input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <Button type="submit" className="w-full">Create Branch</Button>
        </form>
      </Modal>
    </div>
  );
}
