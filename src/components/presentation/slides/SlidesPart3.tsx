"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChefHat,
  Database,
  Globe,
  Mail,
  Phone,
  QrCode,
  ShoppingBag,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
  Utensils,
} from "lucide-react";
import { BrandLockup } from "./SlidesPart1";

function SlideMeta({
  num,
  eyebrow,
  dark = false,
}: {
  num: string;
  eyebrow: string;
  dark?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className={`font-mono text-[11px] font-semibold tracking-widest ${dark ? "text-[#C49A55]" : "text-[#8A6D3B]"}`}>
        {num}
      </span>
      <span className="h-px w-8 bg-[#C49A55]" />
      <span className={`text-[10px] font-semibold uppercase tracking-[0.22em] ${dark ? "text-neutral-300" : "text-[#6B665D]"}`}>
        {eyebrow}
      </span>
    </div>
  );
}

/* ---------------- SLIDE 10: BUSINESS BENEFITS ---------------- */
export function Slide10Benefits() {
  const before = [
    "Manual order coordination",
    "Paper-based menu changes",
    "Kitchen communication confusion",
    "Scattered order records",
    "Manual sales tracking",
  ];
  const after = [
    "Digital table ordering",
    "Centralized order management",
    "Table-wise kitchen display",
    "Easier menu updates",
    "Organized payment records",
    "Sales visibility",
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#F8F6F1] p-7 sm:p-11 lg:p-14 text-[#171717]">
      <SlideMeta num="10" eyebrow="Operational Shift" />

      <div className="my-auto space-y-7 py-4">
        <div className="max-w-3xl">
          <h2 className="font-serif text-3xl font-bold leading-[1.08] sm:text-5xl">
            What Changes for{" "}
            <span className="text-[#E87932]">Your Restaurant?</span>
          </h2>
          <p className="mt-2 text-sm text-[#5C574F]">
            Replace scattered, paper-heavy coordination with one structured workflow your entire team can rely on.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* BEFORE */}
          <div className="rounded-2xl border border-[#DFDBD2] bg-white p-7 shadow-xs">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FEF2F2] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-red-700">
              Before
            </div>
            <div className="mt-5 space-y-4">
              {before.map((item) => (
                <div key={item} className="flex items-center gap-3 border-b border-[#F3F1EB] pb-3 text-sm font-medium text-[#525252] last:border-0">
                  <XCircle className="h-4.5 w-4.5 shrink-0 text-red-500" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* WITH CHATKARA */}
          <div className="rounded-2xl border-2 border-[#E87932]/60 bg-[#171717] p-7 text-white shadow-xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#E87932] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white">
              With Chatkara
            </div>
            <div className="mt-5 space-y-3.5">
              {after.map((item) => (
                <div key={item} className="flex items-center gap-3 border-b border-white/10 pb-2.5 text-sm font-medium text-neutral-100 last:border-0">
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-400" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#E5E1D8] pt-3 text-[11px] text-[#8A857C]">
        <span>Designed to support clearer coordination — actual outcomes vary by restaurant workflow and adoption.</span>
        <span className="font-semibold text-[#171717]">SLIDE 10 / 13</span>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 11: HOW IT WORKS ---------------- */
export function Slide11Workflow() {
  const row1 = [
    { icon: Users, label: "CUSTOMER" },
    { icon: QrCode, label: "TABLE QR" },
    { icon: Utensils, label: "DIGITAL MENU" },
    { icon: ShoppingBag, label: "ORDER PLACED" },
    { icon: Database, label: "CENTRAL DATABASE", highlight: true },
  ];
  const row2 = [
    { icon: ChefHat, label: "FOOD PREPARATION" },
    { icon: UserCheck, label: "WAITER DELIVERY" },
    { icon: CheckCircle2, label: "ORDER COMPLETED", done: true },
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#0F0F10] p-7 sm:p-11 lg:p-14 text-white">
      <SlideMeta num="11" eyebrow="System Architecture" dark />

      <div className="my-auto space-y-6 py-3">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="font-serif text-3xl font-bold leading-[1.08] sm:text-5xl">
            How It <span className="text-[#E87932]">Works</span>
          </h2>
          <p className="mt-2 text-xs text-neutral-400 sm:text-sm">
            Every action flows reliably through one shared backend database.
          </p>
        </div>

        {/* Tier 1 */}
        <div className="flex flex-col items-center gap-2 lg:flex-row lg:justify-center lg:gap-2">
          {row1.map((node, i) => {
            const Icon = node.icon;
            return (
              <React.Fragment key={node.label}>
                <div
                  className={`flex w-full max-w-[200px] items-center gap-3 rounded-xl border px-3.5 py-3 lg:w-auto lg:flex-col lg:gap-2 lg:px-4 lg:py-4 lg:text-center ${
                    node.highlight
                      ? "border-[#C49A55] bg-[#241E15] shadow-[0_0_24px_rgba(196,154,85,0.2)]"
                      : "border-white/12 bg-[#1A1A1C]"
                  }`}
                >
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${node.highlight ? "bg-[#C49A55]/20 text-[#E8C988]" : "bg-white/5 text-[#E87932]"}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-[11px] font-bold tracking-wider">{node.label}</span>
                </div>
                {i < row1.length - 1 && (
                  <>
                    <ArrowRight className="hidden h-4 w-4 shrink-0 text-[#C49A55]/70 lg:block" />
                    <ArrowDown className="h-3.5 w-3.5 text-[#C49A55]/70 lg:hidden" />
                  </>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Center Connector down into split */}
        <div className="flex flex-col items-center">
          <ArrowDown className="h-5 w-5 text-[#C49A55]" />
          <div className="mt-2 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#E87932]/60 bg-[#231914] px-5 py-3.5">
              <ChefHat className="h-5 w-5 text-[#E87932]" />
              <span className="text-xs font-bold tracking-wider">KITCHEN DISPLAY</span>
            </div>
            <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#C49A55]/60 bg-[#1F1B14] px-5 py-3.5">
              <BarChart3 className="h-5 w-5 text-[#C49A55]" />
              <span className="text-xs font-bold tracking-wider">ADMIN DASHBOARD</span>
            </div>
          </div>
          <ArrowDown className="mt-2 h-5 w-5 text-[#C49A55]" />
        </div>

        {/* Tier 2 */}
        <div className="flex flex-col items-center gap-2 lg:flex-row lg:justify-center lg:gap-3">
          {row2.map((node, i) => {
            const Icon = node.icon;
            return (
              <React.Fragment key={node.label}>
                <div
                  className={`flex w-full max-w-[230px] items-center justify-center gap-3 rounded-xl border px-5 py-3.5 ${
                    node.done
                      ? "border-emerald-500/60 bg-emerald-950/60 text-emerald-100"
                      : "border-white/12 bg-[#1A1A1C] text-white"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${node.done ? "text-emerald-400" : "text-[#E87932]"}`} />
                  <span className="text-xs font-bold tracking-wider">{node.label}</span>
                </div>
                {i < row2.length - 1 && (
                  <>
                    <ArrowRight className="hidden h-4 w-4 shrink-0 text-[#C49A55]/70 lg:block" />
                    <ArrowDown className="h-3.5 w-3.5 text-[#C49A55]/70 lg:hidden" />
                  </>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-neutral-500">
        <span>Real-time updates flow cleanly across all connected interfaces.</span>
        <span className="font-semibold text-[#C49A55]">SLIDE 11 / 13</span>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 12: PACKAGES ---------------- */
export function Slide12Packages() {
  const packages = [
    {
      name: "BASIC",
      price: "₹2,999",
      desc: "Essential QR ordering foundation for a single restaurant.",
      items: [
        "Customer QR Digital Menu",
        "Unique Table QR Codes",
        "Cart, Variants & Add-Ons",
        "Central Order Management",
      ],
      featured: false,
    },
    {
      name: "STANDARD",
      price: "₹6,999",
      desc: "Connected daily operations for Owner, Manager & guests.",
      items: [
        "Everything in Basic",
        "Owner & Manager Dashboards",
        "Live Order Tracking Timeline",
        "Menu, Category & Price Editor",
        "Table-Wise Monitoring & Pay at Counter Tracking",
      ],
      featured: true,
    },
    {
      name: "PREMIUM",
      price: "₹9,999",
      desc: "Extended configurable setup with kitchen & payment modules.",
      items: [
        "Everything in Standard",
        "Kitchen Display System (KDS) & Waiter Handoff",
        "Configurable UPI Payment QR & Gateway-Ready Setup",
        "Historical IST Reports & CSV Export",
      ],
      featured: false,
    },
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#F8F6F1] p-7 sm:p-11 lg:p-14 text-[#171717]">
      <SlideMeta num="12" eyebrow="Packages" />

      <div className="my-auto space-y-6 py-3">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="font-serif text-3xl font-bold leading-[1.08] sm:text-4xl lg:text-[46px]">
            Choose the Right Solution for{" "}
            <span className="text-[#E87932]">Your Restaurant.</span>
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {packages.map((pkg) => (
            <div
              key={pkg.name}
              className={`flex flex-col justify-between rounded-2xl border p-6 transition-shadow ${
                pkg.featured
                  ? "border-[#E87932] bg-[#171717] text-white shadow-2xl"
                  : "border-[#E5E1D8] bg-white text-[#171717] shadow-xs"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#C49A55]">
                    {pkg.name}
                  </span>
                  {pkg.featured && (
                    <span className="rounded-full bg-[#E87932] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                      Recommended
                    </span>
                  )}
                </div>
                <div className="mt-3 font-serif text-4xl font-bold tracking-tight">
                  {pkg.price}
                </div>
                <p className={`mt-2 text-xs leading-relaxed ${pkg.featured ? "text-neutral-300" : "text-[#6B665D]"}`}>
                  {pkg.desc}
                </p>
                <div className={`my-4 h-px ${pkg.featured ? "bg-white/10" : "bg-[#F3F1EB]"}`} />
                <ul className="space-y-2.5">
                  {pkg.items.map((it) => (
                    <li key={it} className={`flex items-start gap-2 text-xs ${pkg.featured ? "text-neutral-200" : "text-[#3F3B35]"}`}>
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E87932]" />
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className={`mt-6 rounded-xl border px-3 py-2 text-center text-[10px] font-semibold uppercase tracking-widest ${pkg.featured ? "border-[#C49A55]/40 text-[#E8C988]" : "border-[#EAEAEA] text-[#6B665D]"}`}>
                Demo Package Tier
              </div>
            </div>
          ))}
        </div>

        <p className="text-center text-xs font-medium text-[#5C574F]">
          Final package scope and implementation requirements are confirmed after discussion.
          <span className="block text-[10px] text-[#8A857C] mt-0.5">
            Domain registration, hosting, and payment gateway charges are separate unless explicitly agreed.
          </span>
        </p>
      </div>

      <div className="flex items-center justify-between border-t border-[#E5E1D8] pt-3 text-[11px] text-[#8A857C]">
        <span>Transparent pricing — no automatic paid activation in demo mode.</span>
        <span className="font-semibold text-[#171717]">SLIDE 12 / 13</span>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 13: FINAL CTA ---------------- */
export function Slide13Cta({ onBookDemo }: { onBookDemo?: () => void }) {
  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0A0A0B] p-8 sm:p-12 lg:p-16 text-white">
      <img
        src="/images/menu/biryani.jpg"
        alt="Chatkara signature dining"
        className="absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="absolute inset-0 bg-gradient-to-tr from-[#0A0A0B] via-[#0A0A0B]/90 to-[#0A0A0B]/60" />

      <div className="relative z-10 flex items-center justify-between">
        <SlideMeta num="13" eyebrow="Next Step" dark />
        <Sparkles className="h-5 w-5 text-[#C49A55]" />
      </div>

      <div className="relative z-10 my-auto max-w-3xl py-6">
        <h2 className="font-serif text-3xl font-bold leading-[1.06] sm:text-5xl lg:text-[58px]">
          Ready to Make Your Restaurant{" "}
          <span className="text-[#E87932]">Smarter?</span>
        </h2>
        <p className="mt-5 max-w-2xl text-sm leading-relaxed text-neutral-300 sm:text-lg">
          Let&apos;s simplify ordering, improve kitchen coordination and give you better control over your restaurant.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onBookDemo}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#E87932] px-7 text-xs font-bold uppercase tracking-[0.16em] text-white shadow-lg transition-colors hover:bg-[#D46722] cursor-pointer"
          >
            BOOK A PERSONALIZED DEMO
            <ArrowRight className="h-4 w-4" />
          </button>
          <Link
            href="/t/chk-bandra-t03"
            className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-white/10"
          >
            <QrCode className="h-4 w-4 text-[#C49A55]" />
            Try Table 03 QR Demo
          </Link>
        </div>

        <div className="mt-10 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-3 text-xs">
          <div className="flex items-center gap-2.5 text-neutral-300">
            <Mail className="h-4 w-4 text-[#C49A55] shrink-0" />
            <span className="truncate font-mono text-[11px]">[YOUR BUSINESS EMAIL]</span>
          </div>
          <div className="flex items-center gap-2.5 text-neutral-300">
            <Globe className="h-4 w-4 text-[#C49A55] shrink-0" />
            <span className="truncate font-mono text-[11px]">[YOUR WEBSITE]</span>
          </div>
          <div className="flex items-center gap-2.5 text-neutral-300">
            <Phone className="h-4 w-4 text-[#C49A55] shrink-0" />
            <span className="truncate font-mono text-[11px]">[YOUR BUSINESS PHONE]</span>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
        <BrandLockup dark compact />
        <span className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">
          Thank You • Chatkara × VELTRX
        </span>
      </div>
    </div>
  );
}
