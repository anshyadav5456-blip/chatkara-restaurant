"use client";

import React from "react";
import {
  AlertCircle,
  Bell,
  Clock,
  EyeOff,
  FileWarning,
  LayoutGrid,
  QrCode,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Timer,
  ChefHat,
  CreditCard,
  BarChart3,
  UtensilsCrossed,
  ArrowRight,
  CheckCircle2,
  ClipboardX,
  IndianRupee,
} from "lucide-react";

export function BrandLockup({ dark = true, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-serif text-base font-bold ${
          dark
            ? "border-[#C49A55]/60 bg-[#E87932] text-white"
            : "border-[#C49A55]/40 bg-[#171717] text-[#C49A55]"
        }`}
      >
        C
      </div>
      <div className="leading-none">
        <div className={`font-serif ${compact ? "text-sm" : "text-base"} font-bold tracking-[0.1em] ${dark ? "text-white" : "text-[#171717]"}`}>
          CHATKARA RESTAURANT
        </div>
        <div className={`mt-1 text-[9px] font-semibold uppercase tracking-[0.26em] ${dark ? "text-[#C49A55]" : "text-[#8A6D3B]"}`}>
          Powered by VELTRX
        </div>
      </div>
    </div>
  );
}

function SlideMeta({
  num,
  eyebrow,
  dark = false,
  tag,
}: {
  num: string;
  eyebrow: string;
  dark?: boolean;
  tag?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3">
        <span className={`font-mono text-[11px] font-semibold tracking-widest ${dark ? "text-[#C49A55]" : "text-[#8A6D3B]"}`}>
          {num}
        </span>
        <span className={`h-px w-8 ${dark ? "bg-[#C49A55]/50" : "bg-[#C49A55]"}`} />
        <span className={`text-[10px] font-semibold uppercase tracking-[0.22em] ${dark ? "text-neutral-300" : "text-[#6B665D]"}`}>
          {eyebrow}
        </span>
      </div>
      {tag && (
        <span
          className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] ${
            dark
              ? "border border-[#C49A55]/40 bg-[#C49A55]/10 text-[#E8C988]"
              : "border border-[#E8D5B0] bg-[#FBF6EC] text-[#8A6D3B]"
          }`}
        >
          {tag}
        </span>
      )}
    </div>
  );
}

/* ---------------- SLIDE 1: PREMIUM COVER ---------------- */
export function Slide01Cover() {
  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0A0A0B] p-8 sm:p-12 lg:p-16 text-white">
      <img
        src="/images/hero-chatkara.jpg"
        alt="Chatkara Restaurant modern Indian dining table"
        className="animate-ken-burns absolute inset-0 h-full w-full object-cover opacity-35"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0B] via-[#0A0A0B]/85 to-[#0A0A0B]/35" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B]/95 via-transparent to-[#0A0A0B]/60" />

      {/* Decorative subtle brass corner accents */}
      <div className="pointer-events-none absolute right-10 top-10 hidden h-20 w-20 border-r border-t border-[#C49A55]/35 sm:block" />
      <div className="pointer-events-none absolute bottom-10 left-10 hidden h-20 w-20 border-b border-l border-[#C49A55]/35 sm:block" />

      <div className="relative z-10 flex items-center justify-between">
        <BrandLockup dark />
        <span className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-300 backdrop-blur">
          Client Product Pitch
        </span>
      </div>

      <div className="relative z-10 max-w-4xl py-8">
        <div className="mb-5 inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.26em] text-[#E87932]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#E87932] animate-ambient-pulse" />
          Modern Hospitality Operating System
        </div>
        <h1 className="font-serif text-3xl font-bold leading-[1.06] tracking-tight sm:text-5xl lg:text-[64px]">
          THE SMARTER WAY TO RUN{" "}
          <span className="text-[#E87932]">YOUR</span> RESTAURANT
        </h1>
        <p className="mt-6 max-w-2xl text-sm leading-relaxed text-neutral-300 sm:text-lg">
          Introducing <strong className="font-semibold text-white">CHATKARA</strong> — A Smarter Restaurant Ordering &amp; Management System.
        </p>
        <div className="mt-8 h-px w-24 bg-gradient-to-r from-[#E87932] to-[#C49A55]" />
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5 text-xs text-neutral-400">
        <div className="flex items-center gap-6">
          <span>
            <strong className="text-white">CHATKARA RESTAURANT</strong>
          </span>
          <span className="text-[#C49A55]">•</span>
          <span>Powered by <strong className="text-white">VELTRX</strong></span>
        </div>
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-neutral-400">
          <span>Use arrow keys to navigate</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#E87932]" />
        </div>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 2: THE PROBLEM ---------------- */
export function Slide02Problem() {
  const problems = [
    { num: "01", icon: ClipboardX, title: "Manual order taking", desc: "Paper pads slow down service and create handwriting errors." },
    { num: "02", icon: AlertCircle, title: "Waiter & kitchen confusion", desc: "Verbal handoffs lead to missed modifications during rush hours." },
    { num: "03", icon: FileWarning, title: "Wrong or missed orders", desc: "Dishes reach the wrong table or get forgotten entirely." },
    { num: "04", icon: RefreshCw, title: "Slow menu updates", desc: "Price changes and sold-out dishes require reprints or delays." },
    { num: "05", icon: IndianRupee, title: "Difficult payment tracking", desc: "Unpaid vs. settled bills are hard to reconcile at shift end." },
    { num: "06", icon: EyeOff, title: "No centralized sales visibility", desc: "Owners depend on manual end-of-day phone updates." },
    { num: "07", icon: LayoutGrid, title: "Hard to manage multiple tables", desc: "Tracking table status and open orders gets chaotic on busy nights." },
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#F8F6F1] p-7 sm:p-11 lg:p-14 text-[#171717]">
      <SlideMeta num="02" eyebrow="The Challenge" />

      <div className="my-auto grid gap-8 py-4 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5 space-y-5">
          <h2 className="font-serif text-3xl font-bold leading-[1.1] sm:text-4xl lg:text-[46px]">
            Running a Restaurant Shouldn&apos;t Be This Complicated.
          </h2>
          <p className="text-sm leading-relaxed text-[#5C574F] sm:text-base">
            Every dinner rush exposes the cracks in disconnected, manual workflows — draining staff energy and creating avoidable guest frustration.
          </p>
          <div className="relative hidden overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white p-2 shadow-sm lg:block">
            <img
              src="/images/menu/masala-chai.jpg"
              alt="Hospitality service detail"
              className="aspect-[16/9] w-full rounded-xl object-cover grayscale-[20%]"
            />
            <div className="px-2 pt-2 text-[10px] font-medium uppercase tracking-widest text-[#8A857C]">
              Service slows when tools don&apos;t talk to each other
            </div>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:col-span-7">
          {problems.map((p, idx) => {
            const Icon = p.icon;
            return (
              <div
                key={p.num}
                className={`flex items-start gap-3.5 rounded-xl border border-[#E5E1D8] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${
                  idx === 6 ? "sm:col-span-2" : ""
                }`}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] text-red-600">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-bold text-[#C49A55]">{p.num}</span>
                    <h3 className="text-sm font-semibold text-[#171717]">{p.title}</h3>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#6B665D]">{p.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#E5E1D8] pt-3 text-[11px] text-[#8A857C]">
        <span>Operational friction costs time every single shift.</span>
        <span className="font-semibold text-[#171717]">VELTRX × CHATKARA</span>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 3: THE SOLUTION ---------------- */
export function Slide03Solution() {
  const pillars = [
    {
      num: "01",
      icon: QrCode,
      title: "Customer QR Ordering",
      accent: "border-[#E87932]/50 bg-[#E87932]/10 text-[#E87932]",
      desc: "Guests scan their table QR to browse dishes, customize items, choose payment & track orders live — no app or account needed.",
      sync: "Sends table-tagged orders →",
    },
    {
      num: "02",
      icon: BarChart3,
      title: "Admin & Manager Dashboard",
      accent: "border-[#C49A55]/50 bg-[#C49A55]/10 text-[#C49A55]",
      desc: "Real-time & historical orders, revenue reports, menu & price edits, table QR generation & payment status in one place.",
      sync: "← Live sales & instant menu sync →",
    },
    {
      num: "03",
      icon: ChefHat,
      title: "Kitchen Display System",
      accent: "border-emerald-500/50 bg-emerald-500/10 text-emerald-400",
      desc: "Clear table-wise order tickets with quantities, special instructions, timers, sound alerts & Ready-for-Pickup handoff.",
      sync: "← Syncs prep & pickup status",
    },
  ];

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#121212] p-7 sm:p-11 lg:p-14 text-white">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[#E87932]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-[#C49A55]/10 blur-3xl" />

      <div className="relative z-10">
        <SlideMeta num="03" eyebrow="The Solution" dark />
        <div className="mt-4 max-w-3xl">
          <h2 className="font-serif text-3xl font-bold leading-[1.08] sm:text-5xl">
            One System. Your <span className="text-[#E87932]">Entire Restaurant.</span>
          </h2>
          <p className="mt-3 text-sm text-neutral-300 sm:text-base">
            CHATKARA connects your dining tables, management desk, and kitchen through one shared backend — so every update stays aligned in real time.
          </p>
        </div>
      </div>

      {/* Connected Hub Diagram */}
      <div className="relative z-10 my-auto py-6">
        <div className="grid gap-4 md:grid-cols-3 md:gap-5">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.num}
                className="flex flex-col justify-between rounded-2xl border border-white/12 bg-[#1A1A1B] p-6 transition-colors hover:border-[#C49A55]/60"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl border ${p.accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-neutral-500">{p.num}</span>
                  </div>
                  <h3 className="mt-5 font-serif text-xl font-bold text-white">{p.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-300">{p.desc}</p>
                </div>
                <div className="mt-5 border-t border-white/10 pt-3 font-mono text-[10px] uppercase tracking-wider text-[#C49A55]">
                  {p.sync}
                </div>
              </div>
            );
          })}
        </div>

        {/* Central Connection Bar */}
        <div className="mt-5 flex flex-col items-center">
          <div className="hidden h-6 w-px bg-gradient-to-b from-[#C49A55]/70 to-[#E87932] md:block" />
          <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C49A55]/40 bg-gradient-to-r from-[#1D1A16] via-[#221D17] to-[#1D1A16] px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ambient-pulse" />
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.18em] text-[#C49A55]">
                  Shared Central Database &amp; Real-Time Sync
                </div>
                <div className="text-[11px] text-neutral-400">
                  Orders continue saving safely 24/7 — even when Admin or Manager is logged out.
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-[10px] font-semibold">
              {["Order Sync", "Live Status", "Menu Updates", "Payment State"].map((pill) => (
                <span key={pill} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-neutral-200">
                  {pill}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-neutral-500">
        <span>Configurable workflow: dedicated KDS screen or unified Manager Orders Desk.</span>
        <span className="font-semibold text-[#C49A55]">CHATKARA PLATFORM</span>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 4: CUSTOMER QR ORDERING ---------------- */
export function Slide04QrOrdering() {
  const journey = [
    "Scan Table QR",
    "Digital Menu",
    "Select Items",
    "Add to Cart",
    "Checkout",
    "Track Order",
  ];
  const highlights = [
    "No customer account required",
    "Automatic table identification",
    "Appetizing food photographs",
    "Variants, add-ons & cooking notes",
    "Pay at Counter or configurable UPI/online",
    "Live order progress tracking",
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#F8F6F1] p-7 sm:p-11 lg:p-14 text-[#171717]">
      <SlideMeta num="04" eyebrow="Customer Experience" tag="DEMO VISUAL" />

      <div className="my-auto grid gap-8 py-4 lg:grid-cols-12 lg:items-center">
        {/* Left Story */}
        <div className="space-y-6 lg:col-span-6">
          <h2 className="font-serif text-3xl font-bold leading-[1.08] sm:text-4xl lg:text-[46px]">
            Let Customers Order Directly From Their Tables.
          </h2>

          {/* 6-step Journey Strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            {journey.map((step, i) => (
              <React.Fragment key={step}>
                <span className="rounded-lg border border-[#E5E1D8] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#171717] shadow-xs">
                  <span className="mr-1 font-mono text-[10px] text-[#E87932]">0{i + 1}</span>
                  {step}
                </span>
                {i < journey.length - 1 && (
                  <ArrowRight className="h-3 w-3 shrink-0 text-[#C49A55]" />
                )}
              </React.Fragment>
            ))}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {highlights.map((h) => (
              <div key={h} className="flex items-center gap-2 text-xs font-medium text-[#3F3B35]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E87932]" />
                <span>{h}</span>
              </div>
            ))}
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E8D5B0] bg-[#FBF6EC] px-4 py-2.5 text-xs text-[#6B5733]">
            <Smartphone className="h-4 w-4 text-[#E87932]" />
            Mobile-first experience — guests simply point their camera and order.
          </div>
        </div>

        {/* Right Dual Phone Mockups */}
        <div className="flex items-center justify-center gap-4 lg:col-span-6 lg:gap-6">
          {/* Phone 1: Digital Menu */}
          <div className="w-[185px] sm:w-[215px] rounded-[28px] border-[6px] border-[#171717] bg-[#F8F6F1] shadow-2xl overflow-hidden">
            <div className="mx-auto mt-1.5 h-3 w-16 rounded-full bg-[#171717]" />
            <div className="p-2.5 space-y-2.5">
              <div className="rounded-xl bg-[#171717] px-3 py-2.5 text-white">
                <div className="text-[8px] font-semibold uppercase tracking-[0.2em] text-[#C49A55]">
                  Welcome to Chatkara
                </div>
                <div className="mt-0.5 font-serif text-sm font-bold">Your Table: 03</div>
                <div className="mt-1 text-[9px] text-neutral-300">No login • Dine-In QR</div>
              </div>
              <div className="rounded-xl border border-[#EAEAEA] bg-white p-1.5">
                <img src="/images/menu/paneer-tikka.jpg" alt="Paneer Tikka" className="h-20 w-full rounded-lg object-cover" />
                <div className="flex items-center justify-between px-1 pt-1.5">
                  <div>
                    <div className="text-[10px] font-bold">Paneer Tikka</div>
                    <div className="text-[9px] text-[#8A857C]">₹360</div>
                  </div>
                  <span className="rounded bg-[#E87932] px-1.5 py-0.5 text-[9px] font-bold text-white">+ Add</span>
                </div>
              </div>
              <div className="rounded-xl border border-[#EAEAEA] bg-white p-1.5">
                <img src="/images/menu/butter-chicken.jpg" alt="Butter Chicken" className="h-20 w-full rounded-lg object-cover" />
                <div className="flex items-center justify-between px-1 pt-1.5">
                  <div>
                    <div className="text-[10px] font-bold">Butter Chicken</div>
                    <div className="text-[9px] text-[#8A857C]">₹440</div>
                  </div>
                  <span className="rounded bg-[#E87932] px-1.5 py-0.5 text-[9px] font-bold text-white">+ Add</span>
                </div>
              </div>
            </div>
          </div>

          {/* Phone 2: Cart + Tracking */}
          <div className="mt-8 hidden w-[185px] sm:block sm:w-[215px] rounded-[28px] border-[6px] border-[#171717] bg-white shadow-2xl overflow-hidden">
            <div className="mx-auto mt-1.5 h-3 w-16 rounded-full bg-[#171717]" />
            <div className="p-3 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-2">
                <span className="font-serif text-xs font-bold">Your Order</span>
                <span className="rounded bg-[#FBF6EC] px-1.5 py-0.5 text-[8px] font-bold text-[#8A6D3B]">TABLE 03</span>
              </div>
              <div className="space-y-1.5 text-[10px]">
                <div className="flex justify-between">
                  <span>2× Paneer Tikka</span>
                  <strong>₹720</strong>
                </div>
                <div className="flex justify-between text-[#6B665D]">
                  <span>1× Mango Lassi</span>
                  <span>₹185</span>
                </div>
                <div className="flex justify-between text-[#6B665D]">
                  <span>GST (5%)</span>
                  <span>₹45</span>
                </div>
                <div className="flex justify-between border-t border-[#EAEAEA] pt-1.5 text-xs font-bold">
                  <span>Payable</span>
                  <span>₹950</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[8px] font-semibold">
                <div className="rounded-lg border border-[#E87932] bg-[#FDF1E8] p-1.5 text-center text-[#E87932]">
                  Pay at Counter
                </div>
                <div className="rounded-lg border border-[#EAEAEA] p-1.5 text-center text-[#525252]">
                  UPI QR (Demo)
                </div>
              </div>
              <div className="rounded-xl bg-[#171717] px-2.5 py-2 text-center text-[9px] font-semibold text-white">
                Confirm Order →
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2">
                <div className="text-[8px] font-bold uppercase tracking-wider text-emerald-700">Live Status</div>
                <div className="mt-1 flex items-center gap-1 text-[9px] font-semibold text-emerald-900">
                  <ShoppingBag className="h-3 w-3" /> Order Received → Preparing
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#E5E1D8] pt-3 text-[11px] text-[#8A857C]">
        <span>Sample UI shown using demo dishes &amp; pricing.</span>
        <span className="font-semibold text-[#171717]">SLIDE 04 / 13</span>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 5: SMART KITCHEN DISPLAY ---------------- */
export function Slide05Kds() {
  const features = [
    { icon: Bell, label: "Incoming orders arrive automatically with sound alerts" },
    { icon: UtensilsCrossed, label: "Large, high-contrast table numbers on every ticket" },
    { icon: ShoppingBag, label: "Clear item quantities & customizations" },
    { icon: AlertCircle, label: "Highlighted special cooking instructions" },
    { icon: Timer, label: "Live preparation timers for every active ticket" },
    { icon: RefreshCw, label: "One-tap status updates synced everywhere" },
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#0F0F10] p-7 sm:p-11 lg:p-14 text-white">
      <SlideMeta num="05" eyebrow="Kitchen Display System" dark tag="DEMO VISUAL" />

      <div className="my-auto grid gap-8 py-4 lg:grid-cols-12 lg:items-center">
        {/* Left Dark Tablet Mockup */}
        <div className="lg:col-span-7">
          <div className="rounded-[24px] border-[6px] border-[#262628] bg-[#141415] p-4 shadow-2xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <ChefHat className="h-4 w-4 text-[#E87932]" />
                <span className="font-serif text-sm font-bold">Live Kitchen Command</span>
              </div>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="rounded-full bg-[#E87932] px-2.5 py-0.5 font-semibold text-white">Alert On</span>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-neutral-300">Live Queue (3)</span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-12">
              {/* Highlighted TABLE 04 Order Card */}
              <div className="rounded-xl border-2 border-[#E87932] bg-[#1C1A18] p-4 sm:col-span-7">
                <div className="flex items-start justify-between border-b border-white/10 pb-2.5">
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#E87932]">
                      Dine-In • Preparing
                    </div>
                    <div className="font-serif text-3xl font-bold tracking-tight text-white">
                      TABLE 04
                    </div>
                    <div className="font-mono text-[10px] text-neutral-400">ORDER #CH-104</div>
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-lg bg-[#E87932]/20 px-2 py-1 font-mono text-xs font-bold text-[#FDBA8C]">
                    <Clock className="h-3 w-3" /> 06:42
                  </div>
                </div>

                <div className="my-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-2">
                    <span><strong className="text-[#E87932]">2×</strong> Paneer Tikka</span>
                    <span className="text-[9px] font-semibold text-emerald-400">PREP</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-2">
                    <span><strong className="text-[#E87932]">1×</strong> Cold Coffee</span>
                    <span className="text-[9px] font-semibold text-emerald-400">PREP</span>
                  </div>
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                    ★ Special instruction: <strong>Less spicy</strong>
                  </div>
                </div>

                <div className="rounded-lg bg-emerald-600 py-2 text-center text-xs font-bold text-white">
                  MARK READY FOR PICKUP
                </div>
              </div>

              {/* Adjacent Queue Preview Cards */}
              <div className="hidden flex-col gap-3 sm:col-span-5 sm:flex">
                <div className="rounded-xl border border-white/10 bg-[#1B1B1D] p-3 opacity-85">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-lg font-bold">TABLE 02</span>
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-300">NEW • 01:12</span>
                  </div>
                  <div className="mt-2 text-[11px] text-neutral-300">1× Dal Makhani, 2× Garlic Naan</div>
                  <div className="mt-2 rounded bg-[#E87932]/90 py-1 text-center text-[10px] font-semibold">Accept Order</div>
                </div>
                <div className="rounded-xl border border-emerald-500/40 bg-[#11211B] p-3 opacity-90">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-lg font-bold">TABLE 07</span>
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">READY</span>
                  </div>
                  <div className="mt-2 text-[11px] text-emerald-100">1× Hyderabadi Biryani, 1× Mango Lassi</div>
                  <div className="mt-2 text-[10px] font-semibold text-emerald-300">Waiting for waiter pickup →</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Highlights */}
        <div className="space-y-5 lg:col-span-5">
          <h2 className="font-serif text-3xl font-bold leading-[1.1] sm:text-4xl">
            Every Order. The Right Table.{" "}
            <span className="text-[#C49A55]">The Right Time.</span>
          </h2>
          <p className="text-sm text-neutral-300">
            Built for high-contrast tablet readability so chefs focus on cooking — not deciphering paper slips.
          </p>
          <div className="space-y-3">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.label} className="flex items-center gap-3 text-xs text-neutral-200">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#E87932]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span>{f.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-neutral-500">
        <span>Illustrative demo ticket (#CH-104) shown for presentation purposes.</span>
        <span className="font-semibold text-[#C49A55]">SLIDE 05 / 13</span>
      </div>
    </div>
  );
}

export { CreditCard };
