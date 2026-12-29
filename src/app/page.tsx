import React from "react";
import Link from "next/link";
import {
  QrCode,
  ShieldCheck,
  ClipboardList,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/primitives";
import { getDb } from "@/lib/db";
import { formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const db = getDb();
  const featured = db
    .prepare(
      `SELECT m.id, m.name, m.description, m.base_price, m.image_url, m.is_veg, c.name AS category_name
       FROM menu_items m
       JOIN restaurants r ON r.id = m.restaurant_id
       JOIN menu_categories c ON c.id = m.category_id
       WHERE r.slug = 'chatkara' AND m.is_featured = 1 AND m.is_available = 1 AND m.is_archived = 0
       LIMIT 6`
    )
    .all() as {
    id: string;
    name: string;
    description: string;
    base_price: number;
    image_url: string;
    is_veg: number;
    category_name: string;
  }[];

  const portals = [
    {
      icon: ShieldCheck,
      badge: "01 • OWNER",
      title: "Owner Dashboard",
      desc: "Live & historical IST revenue reports, best-selling dishes, table performance, GST & separate UPI Payment QR settings.",
      href: "/owner/login",
      cta: "Owner Login",
      style: "bg-[#171717] text-white border-[#171717]",
      ctaStyle: "text-[#C49A55]",
    },
    {
      icon: ClipboardList,
      badge: "02 • MANAGER",
      title: "Manager Desk",
      desc: "One focused workspace for live Orders (Accept → Prepare → Ready → Collected → Served & Mark Paid), Menu Editor & Table QR Codes.",
      href: "/manager/login",
      cta: "Manager Login",
      style: "bg-white text-[#171717] border-[#EAEAEA]",
      ctaStyle: "text-[#E87932]",
    },
    {
      icon: QrCode,
      badge: "03 • CUSTOMER",
      title: "QR Ordering System",
      desc: "Mobile-first animated QR welcome screen, full digital menu with variants/add-ons, Pay at Counter or Demo UPI QR, and live order tracking.",
      href: "/t/chk-bandra-t03",
      cta: "Open Table 03 QR",
      style: "bg-[#FBF6EC] text-[#171717] border-[#E8D5B0]",
      ctaStyle: "text-[#8A6D3B]",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#171717]">
      {/* Minimal Navbar — strictly 3 portals */}
      <header className="sticky top-0 z-30 border-b border-[#EAEAEA] bg-[#F8F6F1]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/">
            <BrandLogo />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#525252] md:flex">
            <Link href="/menu" className="hover:text-[#171717] transition-colors">Customer QR Menu</Link>
            <Link href="/t/chk-bandra-t03" className="hover:text-[#171717] transition-colors">Table 03 Demo</Link>
            <Link href="/track/CHK-LIVE-01?token=trk-live-t03" className="hover:text-[#171717] transition-colors">Track Order</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/manager/login"
              className="rounded-lg border border-[#EAEAEA] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#EFEBE1] transition-colors"
            >
              Manager Login
            </Link>
            <Link
              href="/owner/login"
              className="rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2a2a2a] transition-colors"
            >
              Owner Login
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-14 pt-12 sm:px-6 lg:px-8 lg:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 animate-fade-in">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E8D5B0] bg-[#FBF6EC] px-3.5 py-1 text-xs font-medium text-[#8A6D3B]">
              <Sparkles className="h-3.5 w-3.5 text-[#E87932]" />
              Modern Indian Hospitality • Focused 3-View System
            </div>
            <h1 className="mt-5 font-serif text-4xl font-bold leading-[1.08] tracking-tight text-[#171717] sm:text-5xl lg:text-[54px]">
              One Owner. One Manager. Effortless QR Ordering.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#525252]">
              Experience <strong>Chatkara Restaurant</strong> — streamlined to only what matters: direct table QR ordering for guests, a crisp daily desk for your Manager, and live IST insights for the Owner.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/t/chk-bandra-t03"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#E87932] px-6 text-sm font-semibold text-white shadow-sm hover:bg-[#D46722] transition-colors"
              >
                <QrCode className="h-4 w-4" />
                Order via Table 03 QR
              </Link>
              <Link
                href="/manager/login"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#171717] bg-white px-5 text-sm font-semibold text-[#171717] hover:bg-[#EFEBE1] transition-colors"
              >
                <ClipboardList className="h-4 w-4" />
                Manager Login
              </Link>
              <Link
                href="/owner/login"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#171717] px-5 text-sm font-semibold text-white hover:bg-[#2a2a2a] transition-colors"
              >
                <ShieldCheck className="h-4 w-4" />
                Owner Login
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white p-2 shadow-xl">
              <img
                src="/images/hero-chatkara.jpg"
                alt="Chatkara Restaurant modern Indian dining table spread"
                className="aspect-[16/10] w-full rounded-xl object-cover"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-3 pb-2 text-xs text-[#6B665D]">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="font-medium text-[#171717]">Orders save 24/7 (Asia/Kolkata IST)</span>
                </div>
                <span className="font-semibold text-[#C49A55]">Demo Ready</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Core Views */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-3">
          {portals.map((p) => {
            const Icon = p.icon;
            return (
              <Link
                key={p.title}
                href={p.href}
                className={`group flex flex-col justify-between rounded-2xl border p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg ${p.style}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E87932]/15 text-[#E87932]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-[10px] font-bold tracking-[0.18em] text-[#C49A55]">{p.badge}</span>
                  </div>
                  <h2 className="mt-5 font-serif text-2xl font-bold">{p.title}</h2>
                  <p className={`mt-2 text-xs leading-relaxed ${p.style.includes("bg-[#171717]") ? "text-neutral-300" : "text-[#6B665D]"}`}>
                    {p.desc}
                  </p>
                </div>
                <div className={`mt-6 inline-flex items-center gap-1.5 text-xs font-semibold ${p.ctaStyle} group-hover:translate-x-0.5 transition-transform`}>
                  {p.cta}
                  <ArrowRight className="h-4 w-4" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Signature Dishes Showcase */}
      <section className="border-t border-[#EAEAEA] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C49A55]">
                From the Clay Tandoor
              </div>
              <h2 className="mt-1 font-serif text-3xl font-bold text-[#171717]">
                Signature Plates
              </h2>
            </div>
            <Link
              href="/menu"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E87932] hover:underline"
            >
              Browse full QR digital menu
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => (
              <Link
                key={item.id}
                href="/t/chk-bandra-t03"
                className="group overflow-hidden rounded-xl border border-[#EAEAEA] bg-[#FAF9F5] transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EAEAEA]">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C49A55]">
                        {item.category_name}
                      </div>
                      <h3 className="mt-0.5 font-serif text-lg font-bold text-[#171717]">
                        {item.name}
                      </h3>
                    </div>
                    <span className="text-sm font-bold text-[#171717]">
                      {formatINR(item.base_price)}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#6B665D]">
                    {item.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#EAEAEA] bg-[#F8F6F1] py-7 text-center text-xs text-[#6B665D]">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} Chatkara Restaurant • Demo Edition</span>
          <div className="flex items-center gap-4">
            <Link href="/t/chk-bandra-t03" className="hover:text-[#171717]">QR Menu</Link>
            <Link href="/manager/login" className="hover:text-[#171717]">Manager Login</Link>
            <Link href="/owner/login" className="hover:text-[#171717]">Owner Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
