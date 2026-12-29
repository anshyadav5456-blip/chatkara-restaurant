"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Shield, LogOut, Activity, Building2, IndianRupee, Plus, AlertTriangle, LifeBuoy, Receipt } from "lucide-react";
import { toast } from "sonner";
import { Badge, BrandLogo, Button, Card, Input, Label, Modal, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function SuperAdminPage() {
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"TENANTS" | "BILLING" | "HEALTH" | "SUPPORT" | "AUDIT">("TENANTS");
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    ownerName: "",
    ownerEmail: "",
    ownerPassword: "",
    city: "Mumbai",
    address: "",
    planCode: "STANDARD",
  });

  const load = async () => {
    const r = await fetch("/api/super-admin");
    if (r.ok) setData(await r.json());
  };

  useEffect(() => { load(); }, []);

  const updateTenant = async (payload: Record<string, unknown>, msg = "Updated") => {
    const r = await fetch("/api/super-admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (r.ok) {
      toast.success(msg);
      load();
    } else {
      const d = await r.json();
      toast.error(d.error || "Update failed");
    }
  };

  const onboardRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await fetch("/api/super-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error || "Onboarding failed");
        return;
      }
      toast.success(`Onboarded ${form.name} (${d.tenant.slug})`);
      setOnboardOpen(false);
      setForm({ name: "", ownerName: "", ownerEmail: "", ownerPassword: "", city: "Mumbai", address: "", planCode: "STANDARD" });
      load();
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/super-admin/login");
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1]">
      <header className="border-b border-white/10 bg-[#171717] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo dark />
            <Badge tone="gold"><Shield className="h-3 w-3" /> VELTRX Super Admin</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => setOnboardOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Onboard Restaurant
            </Button>
            <Button size="sm" variant="ghost" className="text-neutral-300 hover:text-white" onClick={logout}>
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold text-[#171717]">VELTRX Platform Console</h1>
            <p className="text-sm text-[#6B665D]">
              Internal multi-tenant administration: onboarding, subscriptions, expiry, billing, system health, error logs &amp; support. Customer PII stays strictly isolated inside each tenant.
            </p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl border border-[#EAEAEA] bg-white p-1">
            {(["TENANTS", "BILLING", "HEALTH", "SUPPORT", "AUDIT"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  activeTab === t ? "bg-[#171717] text-white" : "text-[#525252] hover:bg-[#F3F1EB]"
                }`}
              >
                {t.charAt(0) + t.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5"><div className="text-xs text-[#6B665D] flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" /> Registered Tenants</div><div className="mt-1 text-2xl font-bold">{data.platformStats.totalTenants}</div><div className="text-[11px] text-[#8A857C]">{data.platformStats.activeTenants} active • {data.platformStats.trialTenants} trial • {data.platformStats.suspendedTenants} suspended</div></Card>
              <Card className="p-5"><div className="text-xs text-[#6B665D] flex items-center gap-1.5"><IndianRupee className="h-3.5 w-3.5" /> Active MRR</div><div className="mt-1 text-2xl font-bold text-[#E87932]">{formatINR(data.platformStats.mrr)}</div><div className="text-[11px] text-[#8A857C]">Monthly recurring subscriptions</div></Card>
              <Card className="p-5"><div className="text-xs text-[#6B665D]">Platform Usage</div><div className="mt-1 text-2xl font-bold">{data.platformStats.totalOrdersPlatform} ord</div><div className="text-[11px] text-[#8A857C]">{data.platformStats.totalBranchesPlatform} branches • {data.platformStats.totalStaffPlatform} staff</div></Card>
              <Card className="p-5"><div className="text-xs text-[#6B665D] flex items-center gap-1.5"><Activity className="h-3.5 w-3.5 text-emerald-600" /> System Health</div><div className="mt-1 text-sm font-bold text-emerald-700">{data.platformStats.dbHealth}</div><div className="text-[11px] text-[#8A857C]">Uptime {data.platformStats.uptimeSeconds}s • {data.platformStats.unresolvedErrors} errors</div></Card>
            </div>

            {activeTab === "TENANTS" && (
              <>
                <Card className="overflow-hidden">
                  <div className="border-b border-[#EAEAEA] px-5 py-4 text-sm font-semibold">Registered Restaurants</div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
                        <tr><th className="px-4 py-3">Restaurant</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Expiry</th><th className="px-4 py-3">Usage</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Controls</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F1EB]">
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {data.tenants.map((t: any) => (
                          <tr key={t.id} className="hover:bg-[#FAF9F5]">
                            <td className="px-4 py-3"><div className="font-bold">{t.name}</div><div className="text-[10px] text-[#6B665D]">{t.slug} • {t.email}</div></td>
                            <td className="px-4 py-3">
                              <select
                                value={t.plan_code || "BASIC"}
                                onChange={(e) => updateTenant({ restaurantId: t.id, planCode: e.target.value }, "Plan updated")}
                                className="h-8 rounded-lg border border-[#EAEAEA] bg-white px-2 text-xs"
                              >
                                <option value="BASIC">Basic (₹2,999)</option>
                                <option value="STANDARD">Standard (₹6,999)</option>
                                <option value="PREMIUM">Premium (₹9,999)</option>
                              </select>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-[#525252]">
                              {t.current_period_end ? formatDateTime(t.current_period_end) : "—"}
                              <div>
                                <button
                                  type="button"
                                  onClick={() => updateTenant({ restaurantId: t.id, extendDays: 30 }, "Extended by 30 days")}
                                  className="text-[10px] font-semibold text-[#E87932] hover:underline cursor-pointer"
                                >
                                  +30 days
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[#525252]">{t.branch_count} br • {t.table_count} tbl • {t.staff_count} staff • {t.order_count} ord</td>
                            <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                              {t.status !== "ACTIVE" && <Button size="sm" onClick={() => updateTenant({ restaurantId: t.id, status: "ACTIVE" }, "Tenant activated")}>Activate</Button>}
                              {t.status !== "SUSPENDED" && <Button size="sm" variant="danger" onClick={() => updateTenant({ restaurantId: t.id, status: "SUSPENDED" }, "Tenant suspended")}>Suspend</Button>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <div className="grid gap-4 md:grid-cols-3">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {data.plans.map((p: any) => (
                    <Card key={p.id} className="p-5 space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                        <h3 className="font-serif text-lg font-bold">{p.name}</h3>
                        <span className="font-bold text-[#E87932]">{formatINR(p.price_monthly)}/mo</span>
                      </div>
                      <div className="text-[#525252]">Max Branches: <strong>{p.max_branches}</strong> • Tables: <strong>{p.max_tables}</strong> • Staff: <strong>{p.max_staff}</strong></div>
                      <div className="text-[#8A857C]">Menu Items Limit: {p.max_menu_items}</div>
                    </Card>
                  ))}
                </div>
              </>
            )}

            {activeTab === "BILLING" && (
              <Card className="overflow-hidden">
                <div className="border-b border-[#EAEAEA] px-5 py-4 flex items-center gap-2 text-sm font-semibold">
                  <Receipt className="h-4 w-4 text-[#E87932]" /> Subscription Billing Invoices
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
                      <tr><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Restaurant</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Created</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3F1EB]">
                      {data.billingInvoices.length === 0 ? (
                        <tr><td colSpan={5} className="px-4 py-8 text-center text-[#6B665D]">No subscription invoices yet. Onboard a restaurant to generate the first invoice.</td></tr>
                      ) : (
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        data.billingInvoices.map((inv: any) => (
                          <tr key={inv.id}>
                            <td className="px-4 py-3 font-mono font-bold">{inv.invoice_number}</td>
                            <td className="px-4 py-3">{inv.restaurant_name}</td>
                            <td className="px-4 py-3 font-semibold">{formatINR(inv.amount)}</td>
                            <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                            <td className="px-4 py-3 text-[#6B665D]">{formatDateTime(inv.created_at)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {activeTab === "HEALTH" && (
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-600" /> Platform Error Logs</h2>
                {data.errorLogs.length === 0 ? (
                  <div className="text-xs text-emerald-700 py-6 text-center">No platform errors recorded. Database &amp; webhook pipeline healthy.</div>
                ) : (
                  <div className="space-y-2 text-xs">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {data.errorLogs.map((err: any) => (
                      <div key={err.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#EAEAEA] p-3">
                        <div>
                          <div className="font-semibold">{err.severity} • {err.source}</div>
                          <div className="text-[#525252]">{err.message}</div>
                          <div className="text-[10px] text-[#8A857C]">{formatDateTime(err.created_at)}</div>
                        </div>
                        {err.resolved ? <Badge tone="success">Resolved</Badge> : <Button size="sm" variant="outline" onClick={() => updateTenant({ resolveErrorId: err.id }, "Marked resolved")}>Resolve</Button>}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {activeTab === "SUPPORT" && (
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold flex items-center gap-2"><LifeBuoy className="h-4 w-4 text-[#E87932]" /> Tenant Support Queue</h2>
                {data.supportTickets.length === 0 ? (
                  <div className="text-xs text-[#6B665D] py-6 text-center">No open support tickets.</div>
                ) : (
                  <div className="space-y-2 text-xs">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {data.supportTickets.map((tk: any) => (
                      <div key={tk.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#EAEAEA] p-3">
                        <div>
                          <div className="font-semibold">{tk.subject} <span className="text-[#8A857C]">• {tk.restaurant_name || "Platform"}</span></div>
                          <div className="text-[#525252]">{tk.message}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={tk.status} />
                          {tk.status !== "RESOLVED" && (
                            <Button size="sm" variant="outline" onClick={() => updateTenant({ ticketId: tk.id, ticketStatus: "RESOLVED" }, "Ticket resolved")}>Resolve</Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {activeTab === "AUDIT" && (
              <Card className="p-5">
                <h2 className="mb-3 text-sm font-semibold">Platform Audit Events</h2>
                <div className="space-y-2 max-h-96 overflow-y-auto text-[11px]">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {data.auditLogs.map((a: any) => (
                    <div key={a.id} className="flex justify-between gap-2 border-b border-[#F3F1EB] pb-1.5">
                      <span><strong>{a.action}</strong> • {a.entity_type} <span className="text-[#6B665D]">({a.actor_email || "system"})</span></span>
                      <span className="text-[#8A857C] whitespace-nowrap">{formatDateTime(a.created_at)}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )}
      </main>

      <Modal open={onboardOpen} onClose={() => setOnboardOpen(false)} title="Onboard New Restaurant Tenant">
        <form onSubmit={onboardRestaurant} className="space-y-3">
          <div><Label>Restaurant Name *</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Royal Spice Kitchen" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label>Owner Full Name *</Label><Input required value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></div>
            <div><Label>Owner Email *</Label><Input type="email" required value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label>Initial Password (8+ chars) *</Label><Input type="password" minLength={8} required value={form.ownerPassword} onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })} /></div>
            <div>
              <Label>Subscription Plan</Label>
              <select className="h-9.5 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 text-sm" value={form.planCode} onChange={(e) => setForm({ ...form, planCode: e.target.value })}>
                <option value="BASIC">Basic — ₹2,999/mo</option>
                <option value="STANDARD">Standard — ₹6,999/mo</option>
                <option value="PREMIUM">Premium — ₹9,999/mo</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label>City</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
            <div><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          </div>
          <Button type="submit" loading={saving} className="w-full">Create Tenant &amp; Owner Account</Button>
        </form>
      </Modal>
    </div>
  );
}
