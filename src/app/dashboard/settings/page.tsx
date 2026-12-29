"use client";

import React, { useEffect, useState } from "react";
import { Upload, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, Input, Label, PageHeader } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function SettingsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [form, setForm] = useState({
    restaurantName: "",
    phone: "",
    gstin: "",
    tagline: "",
    openingHours: "10:00 - 23:30",
    taxRatePercent: 5,
    serviceChargePercent: 2.5,
    deliveryFee: 49,
    freeDeliveryAbove: 799,
    packagingFee: 25,
    loyaltyPointsPer100: 5,
    loyaltyPointValue: 1,
    minRedeemPoints: 50,
    reservationSlotMinutes: 90,
    maxPartySize: 12,
    demoPaymentsEnabled: true,
    requireOnlinePrepayment: true,
    allowPayAtCounter: true,
    upiId: "chatkara.bandra@upi",
    upiQrImageUrl: "",
    paymentQrNote: "Scan with GPay / PhonePe / Paytm. Demo mode — no real debit is made.",
    receiptFooter: "",
    kdsDelayedThresholdMin: 18,
    soundAlertsDefault: true,
  });

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then((d) => {
      setData(d);
      if (d.settings && d.restaurant) {
        setForm({
          restaurantName: d.restaurant.name || "",
          phone: d.restaurant.phone || "",
          gstin: d.restaurant.gstin || "",
          tagline: d.restaurant.tagline || "",
          openingHours: d.settings.opening_hours || "10:00 - 23:30",
          taxRatePercent: d.settings.tax_rate_percent,
          serviceChargePercent: d.settings.service_charge_percent,
          deliveryFee: d.settings.delivery_fee,
          freeDeliveryAbove: d.settings.free_delivery_above,
          packagingFee: d.settings.packaging_fee,
          loyaltyPointsPer100: d.settings.loyalty_points_per_100,
          loyaltyPointValue: d.settings.loyalty_point_value,
          minRedeemPoints: d.settings.min_redeem_points,
          reservationSlotMinutes: d.settings.reservation_slot_minutes,
          maxPartySize: d.settings.max_party_size,
          demoPaymentsEnabled: Boolean(d.settings.demo_payments_enabled),
          requireOnlinePrepayment: d.settings.require_online_prepayment !== 0,
          allowPayAtCounter: d.settings.allow_pay_at_counter !== 0,
          upiId: d.settings.upi_id || "chatkara.bandra@upi",
          upiQrImageUrl: d.settings.upi_qr_image_url || "",
          paymentQrNote: d.settings.payment_qr_note || "",
          receiptFooter: d.settings.receipt_footer || "",
          kdsDelayedThresholdMin: d.settings.kds_delayed_threshold_min,
          soundAlertsDefault: Boolean(d.settings.sound_alerts_default),
        });
      }
    });
  }, []);

  const uploadQrImage = async (file: File) => {
    setUploadingQr(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) return toast.error(d.error || "Upload failed");
      setForm((f) => ({ ...f, upiQrImageUrl: d.url }));
      toast.success("UPI Payment QR uploaded! Click Save Configuration.");
    } finally {
      setUploadingQr(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (r.ok) toast.success("Restaurant & Payment QR settings saved!");
      else toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title="Restaurant Settings & UPI Payment QR" subtitle="Configure brand details, opening hours (IST), GST rates & separate checkout UPI Payment QR." />

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={save} className="space-y-5 lg:col-span-7">
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold">Brand, Hours &amp; Billing Configuration</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label>Restaurant Name</Label><Input value={form.restaurantName} onChange={(e) => setForm({ ...form, restaurantName: e.target.value })} /></div>
              <div><Label>Opening Hours (IST)</Label><Input value={form.openingHours} onChange={(e) => setForm({ ...form, openingHours: e.target.value })} placeholder="10:00 - 23:30" /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><Label>GSTIN</Label><Input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></div>
              <div><Label>GST Tax Rate (%)</Label><Input type="number" step="0.5" value={form.taxRatePercent} onChange={(e) => setForm({ ...form, taxRatePercent: Number(e.target.value) })} /></div>
              <div><Label>Dine-In Service Charge (%)</Label><Input type="number" step="0.5" value={form.serviceChargePercent} onChange={(e) => setForm({ ...form, serviceChargePercent: Number(e.target.value) })} /></div>
              <div><Label>Delivery Fee (₹)</Label><Input type="number" value={form.deliveryFee} onChange={(e) => setForm({ ...form, deliveryFee: Number(e.target.value) })} /></div>
              <div><Label>Free Delivery Above (₹)</Label><Input type="number" value={form.freeDeliveryAbove} onChange={(e) => setForm({ ...form, freeDeliveryAbove: Number(e.target.value) })} /></div>
              <div><Label>Packaging Fee (₹)</Label><Input type="number" value={form.packagingFee} onChange={(e) => setForm({ ...form, packagingFee: Number(e.target.value) })} /></div>
              <div><Label>Loyalty Pts / ₹100</Label><Input type="number" value={form.loyaltyPointsPer100} onChange={(e) => setForm({ ...form, loyaltyPointsPer100: Number(e.target.value) })} /></div>
            </div>
            <div><Label>Receipt Footer Note</Label><Input value={form.receiptFooter} onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })} /></div>
          </Card>

          {/* SEPARATE PAYMENT QR SYSTEM */}
          <Card className="p-5 space-y-4 border-[#E8D5B0] bg-[#FDFBF6]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#E87932]" />
                <h2 className="text-sm font-semibold text-[#171717]">Separate UPI Payment QR System</h2>
              </div>
              <Badge tone="gold">Distinct from Table QR</Badge>
            </div>
            <p className="text-xs text-[#6B665D]">
              Table Order QRs open the digital menu. This separate Payment QR is shown only at checkout/tracking for UPI payments.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Merchant UPI ID</Label>
                <Input value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} placeholder="chatkara@upi" />
              </div>
              <div>
                <Label>Payment QR Image Upload (JPG/PNG/WEBP)</Label>
                <div className="flex gap-2">
                  <Input value={form.upiQrImageUrl} onChange={(e) => setForm({ ...form, upiQrImageUrl: e.target.value })} placeholder="/uploads/upi-qr.png" />
                  <label className="inline-flex h-9.5 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium hover:bg-[#EFEBE1]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingQr ? "..." : "Upload"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && uploadQrImage(e.target.files[0])} />
                  </label>
                </div>
              </div>
            </div>
            {form.upiQrImageUrl && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EAEAEA] bg-white p-3">
                <div className="flex items-center gap-3">
                  <img src={form.upiQrImageUrl} alt="Configured UPI Payment QR" className="h-20 w-20 rounded-lg object-contain border border-[#EAEAEA]" />
                  <div className="text-xs text-[#525252]">
                    <div className="font-semibold">Active Payment QR Preview</div>
                    <div className="text-[11px] text-[#8A857C]">UPI ID: {form.upiId}</div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setForm((f) => ({ ...f, upiQrImageUrl: "" }))}
                >
                  Remove QR
                </Button>
              </div>
            )}
            <div>
              <Label>Checkout Payment Note</Label>
              <Input value={form.paymentQrNote} onChange={(e) => setForm({ ...form, paymentQrNote: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={form.requireOnlinePrepayment} onChange={(e) => setForm({ ...form, requireOnlinePrepayment: e.target.checked })} className="accent-[#E87932]" />
              <strong>Strict Prepayment:</strong> Hold online/UPI orders in <code>AWAITING_PAYMENT</code> until server-verified (do not notify Kitchen yet)
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={form.allowPayAtCounter} onChange={(e) => setForm({ ...form, allowPayAtCounter: e.target.checked })} className="accent-[#E87932]" />
              Allow <strong>Pay at Counter</strong> option on Customer QR Menu
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={form.demoPaymentsEnabled} onChange={(e) => setForm({ ...form, demoPaymentsEnabled: e.target.checked })} className="accent-[#E87932]" />
              Enable clearly labeled Demo Payment Mode (when Razorpay live keys are unset)
            </label>
            <Button type="submit" loading={saving}>Save Configuration</Button>
          </Card>
        </form>

        <div className="space-y-5 lg:col-span-5">
          {data?.subscription && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">SaaS Subscription Plan</h2>
                <Badge tone="gold">{data.subscription.plan_name}</Badge>
              </div>
              <div className="text-xl font-bold">{formatINR(data.subscription.price_monthly)}<span className="text-xs font-normal text-[#6B665D]">/month (Demo)</span></div>
              <div className="text-[11px] text-[#6B665D]">
                Demo packages: Basic ₹2,999 • Standard ₹6,999 • Premium ₹9,999. Domain, hosting &amp; gateway charges are separate. No billing is activated automatically.
              </div>
              <div className="space-y-1.5 text-xs text-[#525252] border-t border-[#F3F1EB] pt-3">
                <div className="flex justify-between"><span>Branches</span><strong>{data.usage.branches} / {data.subscription.max_branches}</strong></div>
                <div className="flex justify-between"><span>Active Tables</span><strong>{data.usage.tables} / {data.subscription.max_tables}</strong></div>
                <div className="flex justify-between"><span>Staff Accounts</span><strong>{data.usage.staff} / {data.subscription.max_staff}</strong></div>
                <div className="flex justify-between"><span>Menu Items</span><strong>{data.usage.menu_items} / {data.subscription.max_menu_items}</strong></div>
              </div>
            </Card>
          )}

          {data?.integrations && (
            <Card className="p-5 space-y-2.5 text-xs">
              <h2 className="text-sm font-semibold">Platform Integrations Status</h2>
              <div className="flex justify-between"><span>Database Engine</span><Badge tone="info">{data.integrations.supabase.mode}</Badge></div>
              <div className="flex justify-between"><span>Timezone</span><Badge tone="gold">Asia/Kolkata (IST)</Badge></div>
              <div className="flex justify-between"><span>Realtime Sync</span><span className="text-[#6B665D]">{data.integrations.supabase.realtime}</span></div>
              <div className="flex justify-between"><span>Razorpay Live Gateway</span><Badge tone={data.integrations.razorpayLive ? "success" : "warning"}>{data.integrations.razorpayLive ? "Connected" : "Demo Mode"}</Badge></div>
              <div className="flex justify-between"><span>AI Insights Engine</span><Badge tone="gold">{data.integrations.aiProvider}</Badge></div>
            </Card>
          )}

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Recent Audit Trail</h2>
            <div className="space-y-2 max-h-60 overflow-y-auto text-[11px]">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data?.auditLogs || []).slice(0, 12).map((a: any) => (
                <div key={a.id} className="border-b border-[#F3F1EB] pb-1.5">
                  <div className="font-semibold text-[#171717]">{a.action} • <span className="font-normal text-[#6B665D]">{a.entity_type}</span></div>
                  <div className="text-[10px] text-[#8A857C]">{a.actor_email || "System"} • {formatDateTime(a.created_at)}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
