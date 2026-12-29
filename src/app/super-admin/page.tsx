"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Shield, LogOut, Activity, Building2, IndianRupee } from "lucide-react";
import { toast } from "sonner";
import { Badge, BrandLogo, Button, Card, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function SuperAdminPage() {
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);

  const load = async () => {
    const r = await fetch("/api/super-admin");
    if (r.ok) setData(await r.json());
  };

  useEffect(() => { load(); }, []);

  const updateTenant = async (restaurantId: string, payload: Record<string, unknown>) => {
    const r = await fetch("/api/super-admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId, ...payload }),
    });
    if (r.ok) {
      toast.success("Tenant updated");
      load();
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1]">
      <header className="border-b border-white/10 bg-[#171717] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo dark />
            <Badge tone="gold"><Shield className="h-3 w-3" /> SaaS Super Admin</Badge>
          </div>
          <Button size="sm" variant="ghost" className="text-neutral-300 hover:text-white" onClick={logout}>
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#171717]">Platform Administration Console</h1>
          <p className="text-sm text-[#6B665D]">Manage registered restaurant tenants, subscription plans &amp; platform health. Customer PII is strictly isolated per tenant.</p>
        </div>

        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5"><div className="text-xs text-[#6B665D] flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" /> Registered Tenants</div><div className="mt-1 text-2xl font-bold">{data.platformStats.totalTenants}</div><div className="text-[11px] text-[#8A857C]">{data.platformStats.activeTenants} active • {data.platformStats.trialTenants} trial</div></Card>
              <Card className="p-5"><div className="text-xs text-[#6B665D] flex items-center gap-1.5"><IndianRupee className="h-3.5 w-3.5" /> Active MRR</div><div className="mt-1 text-2xl font-bold text-[#E87932]">{formatINR(data.platformStats.mrr)}</div><div className="text-[11px] text-[#8A857C]">Monthly recurring subscriptions</div></Card>
              <Card className="p-5"><div className="text-xs text-[#6B665D]">Platform Orders</div><div className="mt-1 text-2xl font-bold">{data.platformStats.totalOrdersPlatform}</div><div className="text-[11px] text-[#8A857C]">{data.platformStats.totalBranchesPlatform} branches • {data.platformStats.totalStaffPlatform} staff</div></Card>
              <Card className="p-5"><div className="text-xs text-[#6B665D] flex items-center gap-1.5"><Activity className="h-3.5 w-3.5 text-emerald-600" /> System Health</div><div className="mt-1 text-lg font-bold text-emerald-700">{data.platformStats.dbHealth}</div><div className="text-[11px] text-[#8A857C]">Uptime {data.platformStats.uptimeSeconds}s</div></Card>
            </div>

            <Card className="overflow-hidden">
              <div className="border-b border-[#EAEAEA] px-5 py-4 text-sm font-semibold">Registered Restaurants</div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
                    <tr><th className="px-4 py-3">Restaurant</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Usage</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Controls</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F1EB]">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {data.tenants.map((t: any) => (
                      <tr key={t.id} className="hover:bg-[#FAF9F5]">
                        <td className="px-4 py-3"><div className="font-bold">{t.name}</div><div className="text-[10px] text-[#6B665D]">{t.slug} • {t.email}</div></td>
                        <td className="px-4 py-3">
                          <select
                            value={t.plan_code || "BASIC"}
                            onChange={(e) => updateTenant(t.id, { planCode: e.target.value })}
                            className="h-8 rounded-lg border border-[#EAEAEA] bg-white px-2 text-xs"
                          >
                            <option value="BASIC">Basic (₹2,999)</option>
                            <option value="STANDARD">Standard (₹6,999)</option>
                            <option value="PREMIUM">Premium (₹9,999)</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-[#525252]">{t.branch_count} br • {t.table_count} tbl • {t.staff_count} staff • {t.order_count} ord</td>
                        <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                        <td className="px-4 py-3 text-right space-x-1.5">
                          {t.status !== "ACTIVE" && <Button size="sm" onClick={() => updateTenant(t.id, { status: "ACTIVE" })}>Activate</Button>}
                          {t.status !== "SUSPENDED" && <Button size="sm" variant="danger" onClick={() => updateTenant(t.id, { status: "SUSPENDED" })}>Suspend</Button>}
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

            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Platform Audit Events</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto text-[11px]">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {data.auditLogs.map((a: any) => (
                  <div key={a.id} className="flex justify-between border-b border-[#F3F1EB] pb-1.5">
                    <span><strong>{a.action}</strong> • {a.entity_type} ({a.actor_email || "system"})</span>
                    <span className="text-[#8A857C]">{formatDateTime(a.created_at)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
