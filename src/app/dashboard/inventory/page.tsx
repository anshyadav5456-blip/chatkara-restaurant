"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Plus, Download } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
} from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function InventoryPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"STOCK" | "RECIPES" | "SUPPLIERS" | "LEDGER">("STOCK");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [adjustItem, setAdjustItem] = useState<any>(null);
  const [adjType, setAdjType] = useState<"PURCHASE" | "ADJUSTMENT" | "WASTAGE">("PURCHASE");
  const [adjQty, setAdjQty] = useState("5");
  const [adjNotes, setAdjNotes] = useState("");
  const [newSupOpen, setNewSupOpen] = useState(false);
  const [supForm, setSupForm] = useState({ name: "", contactPerson: "", phone: "", category: "Produce" });

  const load = async () => {
    const r = await fetch("/api/inventory");
    if (r.ok) setData(await r.json());
  };

  useEffect(() => {
    load();
    window.addEventListener("chatkara-branch-change", load);
    return () => window.removeEventListener("chatkara-branch-change", load);
  }, []);

  const submitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    const r = await fetch("/api/inventory/adjust", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ingredientId: adjustItem.id,
        txnType: adjType,
        quantityChange: Number(adjQty),
        notes: adjNotes || undefined,
      }),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Adjustment rejected");
    toast.success(`Stock updated: ${d.previousStock} → ${d.newStock} ${adjustItem.unit}`);
    setAdjustItem(null);
    load();
  };

  const addSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/inventory/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(supForm),
    });
    if (r.ok) {
      toast.success("Supplier added");
      setNewSupOpen(false);
      load();
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Inventory, Recipes & Suppliers"
        subtitle="Transactional stock control with automatic recipe deductions, wastage tracking & negative-stock protection."
        actions={
          <>
            <a href="/api/analytics/export?type=inventory" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium">
              <Download className="h-3.5 w-3.5" /> CSV
            </a>
            <Button size="sm" variant="outline" onClick={() => setNewSupOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Supplier
            </Button>
          </>
        }
      />

      {data && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4">
            <div className="text-[11px] text-[#6B665D]">Inventory Valuation</div>
            <div className="mt-1 text-2xl font-bold">{formatINR(data.totalValuation)}</div>
          </Card>
          <Card className="p-4">
            <div className="text-[11px] text-[#6B665D]">Tracked Ingredients</div>
            <div className="mt-1 text-2xl font-bold">{data.ingredients.length}</div>
          </Card>
          <Card className="p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-[#6B665D]">Low-Stock Alerts</div>
              <div className={`mt-1 text-2xl font-bold ${data.lowStockCount > 0 ? "text-red-600" : "text-emerald-700"}`}>
                {data.lowStockCount}
              </div>
            </div>
            {data.lowStockCount > 0 && <AlertTriangle className="h-6 w-6 text-amber-500" />}
          </Card>
        </div>
      )}

      <div className="flex gap-1.5 rounded-xl border border-[#EAEAEA] bg-white p-1 w-fit">
        {(["STOCK", "RECIPES", "SUPPLIERS", "LEDGER"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${tab === t ? "bg-[#171717] text-white" : "text-[#525252]"}`}>
            {t === "STOCK" ? "Ingredients Stock" : t === "RECIPES" ? "Menu Recipes" : t === "SUPPLIERS" ? "Suppliers" : "Audit Ledger"}
          </button>
        ))}
      </div>

      {data && tab === "STOCK" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
                <tr>
                  <th className="px-4 py-3">Ingredient</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Min Stock</th>
                  <th className="px-4 py-3">Unit Cost</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F1EB]">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {data.ingredients.map((i: any) => (
                  <tr key={i.id} className={i.is_low ? "bg-amber-50/50" : "hover:bg-[#FAF9F5]"}>
                    <td className="px-4 py-3 font-semibold">{i.name}</td>
                    <td className="px-4 py-3 text-[#6B665D]">{i.supplier_name || "—"}</td>
                    <td className="px-4 py-3 font-bold">{i.current_stock} {i.unit}</td>
                    <td className="px-4 py-3 text-[#6B665D]">{i.min_stock} {i.unit}</td>
                    <td className="px-4 py-3">{formatINR(i.unit_cost)}/{i.unit}</td>
                    <td className="px-4 py-3 font-medium">{formatINR(i.stock_value)}</td>
                    <td className="px-4 py-3">{i.is_low ? <Badge tone="error">Low Stock</Badge> : <Badge tone="success">Healthy</Badge>}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => { setAdjustItem(i); setAdjType("PURCHASE"); setAdjQty("5"); }}>
                        Restock / Adjust
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {data && tab === "RECIPES" && (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
              <tr><th className="px-4 py-3">Menu Dish</th><th className="px-4 py-3">Ingredient</th><th className="px-4 py-3">Usage / Portion</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {data.recipes.map((r: any) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-semibold">{r.menu_item_name}</td>
                  <td className="px-4 py-2.5">{r.ingredient_name}</td>
                  <td className="px-4 py-2.5 font-mono">{r.quantity_per_unit} {r.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {data && tab === "SUPPLIERS" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {data.suppliers.map((s: any) => (
            <Card key={s.id} className="p-4 space-y-1 text-xs">
              <div className="font-bold text-sm text-[#171717]">{s.name}</div>
              <Badge tone="gold">{s.category}</Badge>
              <div className="pt-2 text-[#525252]">{s.contact_person} • {s.phone}</div>
              <div className="text-[#8A857C]">{s.address}</div>
            </Card>
          ))}
        </div>
      )}

      {data && tab === "LEDGER" && (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
              <tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Ingredient</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Delta</th><th className="px-4 py-3">Notes</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {data.transactions.map((t: any) => (
                <tr key={t.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-[#6B665D]">{formatDateTime(t.created_at)}</td>
                  <td className="px-4 py-2.5 font-medium">{t.ingredient_name}</td>
                  <td className="px-4 py-2.5"><Badge>{t.txn_type}</Badge></td>
                  <td className={`px-4 py-2.5 font-mono font-bold ${t.quantity_change < 0 ? "text-red-600" : "text-emerald-700"}`}>
                    {t.quantity_change > 0 ? `+${t.quantity_change}` : t.quantity_change} {t.unit}
                  </td>
                  <td className="px-4 py-2.5 text-[#6B665D]">{t.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={Boolean(adjustItem)} onClose={() => setAdjustItem(null)} title={`Adjust Stock — ${adjustItem?.name || ""}`}>
        {adjustItem && (
          <form onSubmit={submitAdjust} className="space-y-4">
            <div className="text-xs text-[#6B665D]">Current Balance: <strong>{adjustItem.current_stock} {adjustItem.unit}</strong></div>
            <div>
              <Label>Transaction Type</Label>
              <Select value={adjType} onChange={(e) => setAdjType(e.target.value as typeof adjType)}>
                <option value="PURCHASE">Stock Purchase (+ adds &amp; records expense)</option>
                <option value="WASTAGE">Wastage / Spoilage (- deducts safely)</option>
                <option value="ADJUSTMENT">Manual Reconciliation (+/-)</option>
              </Select>
            </div>
            <div>
              <Label>Quantity ({adjustItem.unit})</Label>
              <Input type="number" step="0.1" required value={adjQty} onChange={(e) => setAdjQty(e.target.value)} />
            </div>
            <div>
              <Label>Notes</Label>
              <Input value={adjNotes} onChange={(e) => setAdjNotes(e.target.value)} placeholder="Invoice # or wastage reason" />
            </div>
            <Button type="submit" className="w-full">Apply Transaction</Button>
          </form>
        )}
      </Modal>

      <Modal open={newSupOpen} onClose={() => setNewSupOpen(false)} title="Add Supplier">
        <form onSubmit={addSupplier} className="space-y-3">
          <div><Label>Supplier Name *</Label><Input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} /></div>
          <div><Label>Contact Person</Label><Input value={supForm.contactPerson} onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })} /></div>
          <div><Label>Phone</Label><Input value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} /></div>
          <div><Label>Category</Label><Input value={supForm.category} onChange={(e) => setSupForm({ ...supForm, category: e.target.value })} /></div>
          <Button type="submit" className="w-full">Save Supplier</Button>
        </form>
      </Modal>
    </div>
  );
}
