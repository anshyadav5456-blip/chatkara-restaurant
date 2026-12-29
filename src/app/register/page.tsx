"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ArrowRight } from "lucide-react";
import { BrandLogo, Button, Input, Label, Card } from "@/components/ui/primitives";

const PLANS = [
  { code: "BASIC", name: "Basic", price: "₹2,999/mo", desc: "1 branch, 15 tables, QR menu & KDS" },
  { code: "STANDARD", name: "Standard", price: "₹6,999/mo", desc: "3 branches, 50 tables, POS & Waiter Handoff" },
  { code: "PREMIUM", name: "Premium", price: "₹9,999/mo", desc: "25 branches, 250 tables, AI Insights & SLA" },
] as const;

export default function RegisterTenantPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    restaurantName: "",
    ownerName: "",
    email: "",
    phone: "",
    password: "",
    branchName: "Main Branch",
    city: "Mumbai",
    address: "",
    planCode: "STANDARD" as "BASIC" | "STANDARD" | "PREMIUM",
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await r.json();
      if (!r.ok) {
        toast.error(data.error || "Registration failed");
        return;
      }
      toast.success("Your isolated restaurant workspace is ready!");
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1] py-10 px-4">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center justify-between">
          <Link href="/"><BrandLogo /></Link>
          <Link href="/login" className="text-xs font-semibold text-[#525252] hover:text-[#171717]">
            Already have an account? Sign in →
          </Link>
        </div>

        <Card className="p-7 sm:p-8">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#C49A55]">
            Multi-Tenant SaaS Onboarding
          </div>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#171717]">
            Launch your restaurant on Chatkara OS
          </h1>
          <p className="mt-1 text-sm text-[#6B665D]">
            14-day free trial with isolated menus, 5 pre-configured QR tables, KDS, POS &amp; analytics.
          </p>

          <form onSubmit={submit} className="mt-6 space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              {PLANS.map((p) => {
                const selected = form.planCode === p.code;
                return (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, planCode: p.code }))}
                    className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                      selected ? "border-[#E87932] bg-[#FDF7F2] ring-1 ring-[#E87932]" : "border-[#EAEAEA] bg-white hover:bg-[#FAF9F5]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#171717]">{p.name}</span>
                      {selected && <Check className="h-4 w-4 text-[#E87932]" />}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[#E87932]">{p.price}</div>
                    <div className="mt-1 text-[11px] text-[#6B665D]">{p.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Restaurant Name *</Label>
                <Input required value={form.restaurantName} onChange={(e) => setForm({ ...form, restaurantName: e.target.value })} placeholder="Bombay Masala House" />
              </div>
              <div>
                <Label>Owner Full Name *</Label>
                <Input required value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} placeholder="Riya Verma" />
              </div>
              <div>
                <Label>Work Email *</Label>
                <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="owner@yourrestaurant.in" />
              </div>
              <div>
                <Label>Phone *</Label>
                <Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98200 12345" />
              </div>
              <div>
                <Label>Password *</Label>
                <Input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Minimum 6 characters" />
              </div>
              <div>
                <Label>First Branch Name *</Label>
                <Input required value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} />
              </div>
              <div>
                <Label>City *</Label>
                <Input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <Label>Branch Address *</Label>
                <Input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="12 MG Road" />
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Create Isolated Workspace
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
