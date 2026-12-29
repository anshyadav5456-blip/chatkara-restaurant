import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChefHat, ClipboardList, QrCode, Shield, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Workspace Access — VELTRX × Chatkara",
  robots: { index: false, follow: false },
};

export default function LoginGatewayPage() {
  const portals = [
    {
      href: "/t/chk-bandra-t03",
      icon: QrCode,
      title: "Customer QR Menu",
      desc: "Guest table ordering, variants, add-ons, verified payment flow & live order tracking (no login required).",
      cta: "Open Table 03 QR",
      cardClass: "border-[#E8D5B0] bg-[#FBF6EC] text-[#171717]",
      iconClass: "bg-[#E87932] text-white",
      ctaClass: "text-[#8A6D3B]",
    },
    {
      href: "/kitchen/login",
      icon: ChefHat,
      title: "Kitchen Display (KDS)",
      desc: "Tablet screen for chefs with real-time sound alerts, prep timers, item status & ready handoff.",
      cta: "Kitchen Login",
      cardClass: "border-emerald-200 bg-emerald-50/70 text-[#171717]",
      iconClass: "bg-emerald-700 text-white",
      ctaClass: "text-emerald-800",
    },
    {
      href: "/manager/login",
      icon: ClipboardList,
      title: "Manager Desk",
      desc: "Accept/reject orders, daily sales table, menu editor, table QRs, staff & payment status.",
      cta: "Manager Login",
      cardClass: "border-[#EAEAEA] bg-white text-[#171717]",
      iconClass: "bg-[#FDF1E8] text-[#E87932]",
      ctaClass: "text-[#E87932]",
    },
    {
      href: "/owner/login",
      icon: ShieldCheck,
      title: "Owner Dashboard",
      desc: "Revenue analytics (today/yesterday/weekly/monthly), tax, UPI Payment QR & business settings.",
      cta: "Owner Login",
      cardClass: "border-[#171717] bg-[#171717] text-white",
      iconClass: "bg-white/10 text-[#C49A55]",
      ctaClass: "text-[#C49A55]",
    },
    {
      href: "/super-admin/login",
      icon: Shield,
      title: "VELTRX Super Admin",
      desc: "Internal platform console for tenant onboarding, subscriptions, billing, health & support logs.",
      cta: "Super Admin Login",
      cardClass: "border-[#C49A55]/40 bg-[#0D0D10] text-white",
      iconClass: "bg-[#C49A55]/20 text-[#C49A55]",
      ctaClass: "text-[#C49A55]",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#171717] flex flex-col">
      <header className="border-b border-[#EAEAEA] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <BrandLogo />
          </Link>
          <Link
            href="/t/chk-bandra-t03"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E87932] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#D46722]"
          >
            <QrCode className="h-3.5 w-3.5" />
            QR Menu
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C49A55]">
            VELTRX × Chatkara Restaurant
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">
            Platform Workspace Portals
          </h1>
          <p className="mt-2 text-sm text-[#6B665D]">
            Each role uses dedicated server-authenticated access with strict tenant isolation.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {portals.map((p) => {
            const Icon = p.icon;
            return (
              <Link
                key={p.href}
                href={p.href}
                className={`group flex flex-col justify-between rounded-2xl border p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg ${p.cardClass}`}
              >
                <div>
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${p.iconClass}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-5 font-serif text-2xl font-bold">{p.title}</h2>
                  <p className={`mt-2 text-xs leading-relaxed ${p.cardClass.includes("text-white") ? "text-neutral-300" : "text-[#6B665D]"}`}>
                    {p.desc}
                  </p>
                </div>
                <div className={`mt-6 inline-flex items-center gap-2 text-xs font-semibold ${p.ctaClass} group-hover:translate-x-0.5 transition-transform`}>
                  {p.cta} <ArrowRight className="h-4 w-4" />
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
