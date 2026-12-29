"use client";

import React, { useEffect, useState } from "react";
import { Plus, QrCode, Printer, History, Pencil, RefreshCw, Power } from "lucide-react";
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
  StatusBadge,
} from "@/components/ui/primitives";
import { TableQrCard } from "@/components/qr/TableQrCard";
import { formatDateTime, formatINR } from "@/lib/utils";
import { TABLE_STATUSES } from "@/lib/constants";

interface TableRow {
  id: string;
  table_number: string;
  label: string;
  section: string;
  capacity: number;
  qr_token: string;
  status: string;
  is_active: number;
  branch_name: string;
  active_order_number: string | null;
  active_order_amount: number | null;
  active_order_status: string | null;
  reservation_label: string | null;
}

const STATUS_STYLES: Record<string, string> = {
  AVAILABLE: "border-emerald-200 bg-emerald-50/50",
  OCCUPIED: "border-[#171717]/40 bg-[#F3F1EB]",
  ORDER_PENDING: "border-[#E87932]/50 bg-[#FDF7F2]",
  PREPARING: "border-amber-300 bg-amber-50/60",
  BILL_PENDING: "border-amber-400 bg-amber-50",
  RESERVED: "border-[#C49A55] bg-[#FBF6EC]",
};

export default function TablesFloorPlanPage() {
  const [tables, setTables] = useState<TableRow[]>([]);
  const [showQrSheet, setShowQrSheet] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editTable, setEditTable] = useState<TableRow | null>(null);
  const [editForm, setEditForm] = useState({ tableNumber: "", label: "", section: "Main Dining", capacity: 4 });
  const [qrTable, setQrTable] = useState<TableRow | null>(null);
  const [historyData, setHistoryData] = useState<{ table: TableRow; history: { id: string; order_number: string; total_amount: number; status: string; payment_status: string; created_at: string }[] } | null>(null);
  const [form, setForm] = useState({ tableNumber: "", label: "", section: "Main Dining", capacity: 4 });

  const load = async () => {
    const r = await fetch("/api/tables?includeDisabled=1");
    if (r.ok) {
      const d = await r.json();
      setTables(d.tables || []);
    }
  };

  useEffect(() => {
    load();
    const onRefresh = () => load();
    window.addEventListener("chatkara-sse", onRefresh);
    window.addEventListener("chatkara-branch-change", onRefresh);
    return () => {
      window.removeEventListener("chatkara-sse", onRefresh);
      window.removeEventListener("chatkara-branch-change", onRefresh);
    };
  }, []);

  const addTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Could not add table");
    toast.success(`Added ${form.label} with unique QR code!`);
    setAddOpen(false);
    setForm({ tableNumber: "", label: "", section: "Main Dining", capacity: 4 });
    load();
  };

  const openEdit = (t: TableRow) => {
    setEditTable(t);
    setEditForm({ tableNumber: t.table_number, label: t.label, section: t.section, capacity: t.capacity });
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTable) return;
    const r = await fetch(`/api/tables/${editTable.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Could not update table");
    toast.success("Table details updated!");
    setEditTable(null);
    load();
  };

  const changeStatus = async (id: string, status: string) => {
    const r = await fetch(`/api/tables/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      toast.success("Table status updated");
      load();
    }
  };

  const toggleActive = async (t: TableRow) => {
    const r = await fetch(`/api/tables/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: t.is_active === 0 }),
    });
    if (r.ok) {
      toast.success(t.is_active ? `${t.label} disabled (QR paused)` : `${t.label} enabled`);
      load();
    }
  };

  const regenerateQr = async (t: TableRow) => {
    if (!confirm(`Regenerate QR code for ${t.label}? Previously printed QR stickers for this table will stop working.`)) return;
    const r = await fetch(`/api/tables/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ regenerateQr: true }),
    });
    const d = await r.json();
    if (r.ok && d.qrToken) {
      toast.success(`New QR code generated for ${t.label}`);
      setQrTable({ ...t, qr_token: d.qrToken });
      load();
    }
  };

  const openHistory = async (id: string) => {
    const r = await fetch(`/api/tables/${id}`);
    if (r.ok) setHistoryData(await r.json());
  };

  const activeTables = tables.filter((t) => t.is_active === 1);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="no-print">
        <PageHeader
          title="Table & QR Code Management"
          subtitle="Manage table order QRs (separate from UPI Payment QR), edit numbers, enable/disable & regenerate tokens."
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => setShowQrSheet((v) => !v)}>
                <QrCode className="h-3.5 w-3.5" />
                {showQrSheet ? "View Floor Plan" : "Print All QR Codes"}
              </Button>
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Table
              </Button>
            </>
          }
        />
      </div>

      {showQrSheet ? (
        <div className="space-y-4">
          <div className="no-print flex items-center justify-between rounded-xl border border-[#EAEAEA] bg-white p-4">
            <span className="text-xs text-[#525252]">Ready to print all {activeTables.length} active table tent QR codes.</span>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print QR Sheet
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {activeTables.map((t) => (
              <TableQrCard
                key={t.id}
                tableNumber={t.table_number}
                label={t.label}
                branchName={t.branch_name}
                qrToken={t.qr_token}
                capacity={t.capacity}
              />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-[11px]">
            {TABLE_STATUSES.map((s) => (
              <div key={s} className="inline-flex items-center gap-1.5 rounded-full border border-[#EAEAEA] bg-white px-3 py-1">
                <StatusBadge status={s} />
                <span className="font-semibold">{activeTables.filter((t) => t.status === s).length}</span>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {tables.map((t) => (
              <Card key={t.id} className={`flex flex-col justify-between p-4 border-2 transition-all ${t.is_active === 0 ? "border-dashed border-neutral-300 bg-neutral-100 opacity-65" : STATUS_STYLES[t.status] || ""}`}>
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="whitespace-nowrap font-serif text-lg font-bold text-[#171717]">{t.label}</div>
                      <div className="text-[11px] text-[#6B665D]">{t.section} • {t.capacity} seats</div>
                    </div>
                    <div className="shrink-0">
                      {t.is_active === 0 ? <Badge tone="dark">Disabled</Badge> : <StatusBadge status={t.status} />}
                    </div>
                  </div>

                  {t.active_order_number && (
                    <div className="mt-3 rounded-lg bg-white/90 border border-[#EAEAEA] p-2 text-[11px]">
                      <div className="font-mono font-bold text-[#171717]">{t.active_order_number}</div>
                      <div className="text-[#E87932] font-semibold">{formatINR(t.active_order_amount || 0)}</div>
                    </div>
                  )}
                  {t.reservation_label && (
                    <div className="mt-2 rounded-lg bg-[#FBF6EC] border border-[#E8D5B0] px-2 py-1 text-[10px] font-medium text-[#8A6D3B]">
                      Reserved: {t.reservation_label}
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2">
                  {t.is_active === 1 && (
                    <select
                      value={t.status}
                      onChange={(e) => changeStatus(t.id, e.target.value)}
                      className="h-8 w-full rounded-lg border border-[#EAEAEA] bg-white px-2 text-[11px] font-medium"
                    >
                      {TABLE_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                    </select>
                  )}
                  <div className="flex items-center justify-between gap-1">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => setQrTable(t)}>
                      <QrCode className="h-3.5 w-3.5" /> QR
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openEdit(t)} title="Edit Table">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openHistory(t.id)} title="History">
                      <History className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleActive(t)} title={t.is_active ? "Disable Table" : "Enable Table"}>
                      <Power className={`h-3.5 w-3.5 ${t.is_active ? "text-emerald-600" : "text-red-500"}`} />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Add Table Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Dining Table">
        <form onSubmit={addTable} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Table Number *</Label>
              <Input required value={form.tableNumber} onChange={(e) => setForm({ ...form, tableNumber: e.target.value, label: `Table ${e.target.value}` })} placeholder="11" />
            </div>
            <div>
              <Label>Capacity *</Label>
              <Input type="number" min={1} max={30} required value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <Label>Display Label *</Label>
            <Input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Table 11" />
          </div>
          <div>
            <Label>Floor Section</Label>
            <Select value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>
              <option>Main Dining</option>
              <option>Window Lounge</option>
              <option>Private Terrace</option>
              <option>Chef&apos;s Counter</option>
              <option>Courtyard</option>
            </Select>
          </div>
          <Button type="submit" className="w-full">Create Table &amp; Generate QR</Button>
        </form>
      </Modal>

      {/* Edit Table Modal */}
      <Modal open={Boolean(editTable)} onClose={() => setEditTable(null)} title={`Edit ${editTable?.label || "Table"}`}>
        <form onSubmit={saveEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Table Number *</Label>
              <Input required value={editForm.tableNumber} onChange={(e) => setEditForm({ ...editForm, tableNumber: e.target.value })} />
            </div>
            <div>
              <Label>Capacity *</Label>
              <Input type="number" min={1} max={30} required value={editForm.capacity} onChange={(e) => setEditForm({ ...editForm, capacity: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <Label>Display Label *</Label>
            <Input required value={editForm.label} onChange={(e) => setEditForm({ ...editForm, label: e.target.value })} />
          </div>
          <div>
            <Label>Floor Section</Label>
            <Input value={editForm.section} onChange={(e) => setEditForm({ ...editForm, section: e.target.value })} />
          </div>
          <Button type="submit" className="w-full">Save Changes</Button>
        </form>
      </Modal>

      {/* Single QR Preview + Regenerate */}
      <Modal open={Boolean(qrTable)} onClose={() => setQrTable(null)} title={qrTable ? `${qrTable.label} Order QR Code` : ""}>
        {qrTable && (
          <div className="flex flex-col items-center gap-4">
            <TableQrCard
              tableNumber={qrTable.table_number}
              label={qrTable.label}
              branchName={qrTable.branch_name}
              qrToken={qrTable.qr_token}
              capacity={qrTable.capacity}
            />
            <Button variant="outline" size="sm" onClick={() => regenerateQr(qrTable)}>
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate QR Token
            </Button>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(historyData)} onClose={() => setHistoryData(null)} title={historyData ? `${historyData.table.label} — Order History` : ""}>
        {historyData && (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {historyData.history.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#6B665D]">No orders recorded on this table yet.</div>
            ) : (
              historyData.history.map((h) => (
                <div key={h.id} className="flex items-center justify-between rounded-lg border border-[#EAEAEA] p-3 text-xs">
                  <div>
                    <div className="font-mono font-bold">{h.order_number}</div>
                    <div className="text-[10px] text-[#6B665D]">{formatDateTime(h.created_at)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">{formatINR(h.total_amount)}</div>
                    <StatusBadge status={h.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
