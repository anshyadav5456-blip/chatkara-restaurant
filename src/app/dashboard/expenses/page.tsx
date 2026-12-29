"use client";

import React, { useEffect, useState } from "react";
import { Plus, Download } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, Input, Label, Modal, PageHeader, Select } from "@/components/ui/primitives";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { formatINR, labelize } from "@/lib/utils";

export default function ExpensesPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    category: "INGREDIENT_PURCHASES",
    title: "",
    amount: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    vendor: "",
    paymentMethod: "BANK_TRANSFER",
    notes: "",
  });

  const load = async () => {
    const r = await fetch("/api/expenses");
    if (r.ok) setData(await r.json());
  };

  useEffect(() => {
    load();
    window.addEventListener("chatkara-branch-change", load);
    return () => window.removeEventListener("chatkara-branch-change", load);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, amount: Number(form.amount) }),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Failed to record expense");
    toast.success("Expense recorded & P&L updated");
    setOpen(false);
    setForm({ ...form, title: "", amount: "", vendor: "", notes: "" });
    load();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Expenses & Financial P&L"
        subtitle="Track operating expenses and calculate true gross & estimated net profit."
        actions={
          <>
            <a href="/api/analytics/export?type=expenses" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium">
              <Download className="h-3.5 w-3.5" /> CSV
            </a>
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Record Expense
            </Button>
          </>
        }
      />

      {data && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4"><div className="text-[11px] text-[#6B665D]">Net Sales (30d)</div><div className="mt-1 text-xl font-bold">{formatINR(data.pnl.netSales)}</div></Card>
          <Card className="p-4"><div className="text-[11px] text-[#6B665D]">Gross Profit (after COGS)</div><div className="mt-1 text-xl font-bold text-[#8A6D3B]">{formatINR(data.pnl.grossProfit)}</div></Card>
          <Card className="p-4"><div className="text-[11px] text-[#6B665D]">Operating Expenses</div><div className="mt-1 text-xl font-bold text-red-700">{formatINR(data.pnl.operatingExpenses)}</div></Card>
          <Card className="p-4"><div className="text-[11px] text-[#6B665D]">Estimated Net Profit</div><div className={`mt-1 text-xl font-bold ${data.pnl.estimatedNetProfit >= 0 ? "text-emerald-700" : "text-red-700"}`}>{formatINR(data.pnl.estimatedNetProfit)}</div></Card>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
              <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Branch</th><th className="px-4 py-3">Vendor</th><th className="px-4 py-3 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data?.expenses || []).map((e: any) => (
                <tr key={e.id} className="hover:bg-[#FAF9F5]">
                  <td className="px-4 py-3 whitespace-nowrap">{e.expense_date}</td>
                  <td className="px-4 py-3"><Badge>{labelize(e.category)}</Badge></td>
                  <td className="px-4 py-3 font-semibold">{e.title}</td>
                  <td className="px-4 py-3 text-[#6B665D]">{e.branch_name}</td>
                  <td className="px-4 py-3 text-[#6B665D]">{e.vendor || "—"}</td>
                  <td className="px-4 py-3 text-right font-bold text-red-700">{formatINR(e.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Record Operating Expense">
        <form onSubmit={submit} className="space-y-3.5">
          <div>
            <Label>Category</Label>
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{labelize(c)}</option>)}
            </Select>
          </div>
          <div><Label>Title *</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Weekly Electricity Bill" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Amount (INR) *</Label><Input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div><Label>Date *</Label><Input type="date" required value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} /></div>
          </div>
          <div><Label>Vendor</Label><Input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} /></div>
          <Button type="submit" className="w-full">Save Expense</Button>
        </form>
      </Modal>
    </div>
  );
}
