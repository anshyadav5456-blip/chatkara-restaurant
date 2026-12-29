"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Lock, ArrowRight, Sparkles, KeyRound, QrCode, ShieldCheck, ClipboardList, ChefHat, Shield } from "lucide-react";
import { BrandLogo, Button, Input, Label, Badge, Modal } from "@/components/ui/primitives";

const PORTAL_CONFIG = {
  OWNER: {
    role: "OWNER" as const,
    kicker: "Owner Portal",
    title: "Owner Sign In",
    subtitle: "Full visibility across revenue analytics, orders, menu, table QRs, staff, tax & UPI payment QR.",
    sideHeadline: "Complete business clarity in real time.",
    sideBody: "Track today's IST revenue, yesterday, weekly & monthly reports, live orders, menu pricing, and payment QR configuration.",
    placeholderEmail: "owner@chatkara.in",
    demoEmail: "owner@chatkara.in",
    demoPass: "Owner@1234",
    demoLabel: "Owner Demo Account",
    otherLabel: "Manager Login",
    otherHref: "/manager/login",
    defaultRedirect: "/dashboard",
    Icon: ShieldCheck,
    accentClass: "text-[#C49A55]",
    panelBg: "bg-[#171717]",
  },
  MANAGER: {
    role: "MANAGER" as const,
    kicker: "Manager Portal",
    title: "Manager Sign In",
    subtitle: "Run daily floor operations — accept/reject orders, manage menu & tables, confirm payments & oversee kitchen.",
    sideHeadline: "Orders, menu & tables in one simple desk.",
    sideBody: "Customer QR orders keep arriving 24/7. Manage live order status, table occupancy, pricing, availability & daily sales.",
    placeholderEmail: "manager@chatkara.in",
    demoEmail: "manager@chatkara.in",
    demoPass: "Manager@1234",
    demoLabel: "Manager Demo Account",
    otherLabel: "Kitchen Login",
    otherHref: "/kitchen/login",
    defaultRedirect: "/dashboard/orders",
    Icon: ClipboardList,
    accentClass: "text-[#E87932]",
    panelBg: "bg-[#1F1A17]",
  },
  KITCHEN: {
    role: "KITCHEN" as const,
    kicker: "Kitchen Display System",
    title: "Kitchen Staff Sign In",
    subtitle: "Tablet-ready kitchen screen with live sound alerts, timers, item prep tracking & ready handoff.",
    sideHeadline: "Fast, focused kitchen coordination.",
    sideBody: "Only verified/confirmed orders appear here. Mark dishes Preparing and Ready for Pickup with instant customer sync.",
    placeholderEmail: "kitchen@chatkara.in",
    demoEmail: "kitchen@chatkara.in",
    demoPass: "Kitchen@1234",
    demoLabel: "Kitchen Demo Account",
    otherLabel: "Manager Login",
    otherHref: "/manager/login",
    defaultRedirect: "/dashboard/kds",
    Icon: ChefHat,
    accentClass: "text-emerald-400",
    panelBg: "bg-[#101815]",
  },
  SUPER_ADMIN: {
    role: "SUPER_ADMIN" as const,
    kicker: "VELTRX Platform Console",
    title: "Super Admin Sign In",
    subtitle: "Internal VELTRX platform console for tenant onboarding, plans, billing, health & support logs.",
    sideHeadline: "Multi-tenant SaaS operations, isolated & audited.",
    sideBody: "Strictly authorized server-side RBAC. Tenant customer PII stays isolated inside each restaurant account.",
    placeholderEmail: "admin@chatkara-saas.io",
    demoEmail: "admin@chatkara-saas.io",
    demoPass: "Admin@1234",
    demoLabel: "VELTRX Admin Demo Account",
    otherLabel: "Owner Login",
    otherHref: "/owner/login",
    defaultRedirect: "/super-admin",
    Icon: Shield,
    accentClass: "text-[#C49A55]",
    panelBg: "bg-[#0D0D10]",
  },
};

export function RoleLoginForm({ portal }: { portal: "OWNER" | "MANAGER" | "KITCHEN" | "SUPER_ADMIN" }) {
  const cfg = PORTAL_CONFIG[portal];
  const Icon = cfg.Icon;
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<"REQUEST" | "CONFIRM">("REQUEST");
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [demoIssuedToken, setDemoIssuedToken] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, expectedRole: cfg.role }),
      });
      const data = await r.json();
      if (!r.ok) {
        toast.error(data.error || "Sign in failed");
        return;
      }
      toast.success(`Welcome back, ${data.user.fullName}`);
      router.push(data.redirectTo || cfg.defaultRedirect);
      router.refresh();
    } catch {
      toast.error("Network error while signing in");
    } finally {
      setLoading(false);
    }
  };

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetLoading(true);
    try {
      const r = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REQUEST", email: resetEmail }),
      });
      const d = await r.json();
      if (!r.ok) return toast.error(d.error || "Could not request reset");
      toast.success(d.message);
      if (d.demoResetToken) {
        setDemoIssuedToken(d.demoResetToken);
        setResetToken(d.demoResetToken);
      }
      setResetStep("CONFIRM");
    } finally {
      setResetLoading(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetLoading(true);
    try {
      const r = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CONFIRM", token: resetToken, newPassword }),
      });
      const d = await r.json();
      if (!r.ok) return toast.error(d.error || "Reset failed");
      toast.success("Password updated! Sign in with your new password.");
      setResetOpen(false);
      setResetStep("REQUEST");
      setEmail(resetEmail);
      setPassword("");
      setDemoIssuedToken(null);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-[#F8F6F1] lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className={`relative hidden overflow-hidden ${cfg.panelBg} p-10 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between`}>
        <div>
          <Link href="/">
            <BrandLogo dark />
          </Link>
          <div className={`mt-10 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest ${cfg.accentClass}`}>
            <Icon className="h-3.5 w-3.5" />
            {cfg.kicker}
          </div>
          <h1 className="mt-5 font-serif text-4xl font-bold leading-tight">
            {cfg.sideHeadline}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-neutral-300">
            {cfg.sideBody}
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border border-white/10">
          <img
            src="/images/hero-chatkara.jpg"
            alt="Chatkara dining spread"
            className="aspect-[16/9] w-full object-cover opacity-90"
          />
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link href="/"><BrandLogo /></Link>
            <Link href="/t/chk-bandra-t03" className="text-xs font-semibold text-[#E87932]">QR Menu →</Link>
          </div>

          <div className="rounded-2xl border border-[#EAEAEA] bg-white p-7 shadow-sm">
            <div className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${cfg.accentClass}`}>
              <Lock className="h-3.5 w-3.5" />
              {cfg.kicker}
            </div>
            <h2 className="mt-2 font-serif text-2xl font-bold text-[#171717]">
              {cfg.title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#6B665D]">
              {cfg.subtitle}
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="email">Email / Gmail Address</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={`${cfg.placeholderEmail} or you@gmail.com`}
                  autoComplete="email"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email || cfg.demoEmail);
                      setResetStep("REQUEST");
                      setDemoIssuedToken(null);
                      setResetOpen(true);
                    }}
                    className="mb-1.5 text-[11px] font-medium text-[#E87932] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
              <Button type="submit" className="w-full" size="lg" loading={loading}>
                Sign In to {cfg.kicker}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F1EB] pt-4 text-xs text-[#6B665D]">
              <Link href={cfg.otherHref} className="font-medium text-[#171717] hover:text-[#E87932]">
                Switch to {cfg.otherLabel} →
              </Link>
              <Link href="/t/chk-bandra-t03" className="inline-flex items-center gap-1 font-medium text-[#E87932] hover:underline">
                <QrCode className="h-3.5 w-3.5" />
                Customer QR Menu
              </Link>
            </div>
          </div>

          {demoMode && (
            <div className="mt-5 rounded-2xl border border-[#E8D5B0] bg-[#FBF6EC] p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A6D3B]">
                  <Sparkles className="h-3.5 w-3.5 text-[#E87932]" />
                  {cfg.demoLabel}
                </span>
                <Badge tone="gold">DEMO MODE</Badge>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmail(cfg.demoEmail);
                  setPassword(cfg.demoPass);
                }}
                className="mt-3 flex w-full items-center justify-between rounded-xl border border-[#E8D5B0] bg-white px-4 py-3 text-left transition-colors hover:border-[#E87932] cursor-pointer"
              >
                <div>
                  <div className="text-xs font-semibold text-[#171717]">{cfg.demoEmail}</div>
                  <div className="text-[11px] text-[#6B665D]">Password: <code className="font-mono">{cfg.demoPass}</code></div>
                </div>
                <span className="rounded-lg bg-[#FDF1E8] px-2.5 py-1 text-[11px] font-semibold text-[#E87932]">
                  Auto-fill
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Password Reset Modal */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={`Reset ${cfg.kicker} Password`}
        description={resetStep === "REQUEST" ? "Request a 30-minute secure reset token." : "Enter your reset token and new password."}
      >
        {resetStep === "REQUEST" ? (
          <form onSubmit={requestReset} className="space-y-4">
            <div>
              <Label>Registered Email / Gmail</Label>
              <Input type="email" required value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} placeholder={cfg.placeholderEmail} />
            </div>
            <p className="text-[11px] text-[#6B665D]">
              In production, SMTP sends this link privately to your inbox. In Demo Mode, a hashed DB token is generated and shown below for testing.
            </p>
            <Button type="submit" className="w-full" loading={resetLoading}>
              <KeyRound className="h-4 w-4" /> Send Reset Token
            </Button>
          </form>
        ) : (
          <form onSubmit={confirmReset} className="space-y-4">
            {demoIssuedToken && (
              <div className="rounded-xl border border-[#E8D5B0] bg-[#FBF6EC] p-3 text-[11px] text-[#8A6D3B]">
                <strong>DEMO MODE Reset Token:</strong>{" "}
                <code className="break-all font-mono">{demoIssuedToken}</code>
              </div>
            )}
            <div>
              <Label>Reset Token *</Label>
              <Input required value={resetToken} onChange={(e) => setResetToken(e.target.value)} />
            </div>
            <div>
              <Label>New Password (min 6 chars) *</Label>
              <Input type="password" minLength={6} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" loading={resetLoading}>
              Confirm New Password
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
