"use client";

import React from "react";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Edit3,
  Image as ImageIcon,
  Layers,
  QrCode,
  Receipt,
  ShieldCheck,
  Smartphone,
  ToggleLeft,
  TrendingUp,
  UserCheck,
  Wallet,
} from "lucide-react";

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
        <span className="h-px w-8 bg-[#C49A55]" />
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

/* ---------------- SLIDE 6: WAITER HANDOFF ---------------- */
export function Slide06WaiterHandoff() {
  const stages = [
    { step: "01", label: "NEW ORDER", sub: "Received from QR", bg: "bg-white border-[#E5E1D8] text-[#171717]" },
    { step: "02", label: "PREPARING", sub: "In kitchen queue", bg: "bg-[#FDF1E8] border-[#F3C8AA] text-[#B85016]" },
    { step: "03", label: "READY FOR PICKUP", sub: "Table # highlighted", bg: "bg-emerald-600 border-emerald-600 text-white" },
    { step: "04", label: "COLLECTED", sub: "Waiter assigned", bg: "bg-[#171717] border-[#171717] text-white" },
    { step: "05", label: "SERVED", sub: "Delivered to table", bg: "bg-[#FBF6EC] border-[#C49A55] text-[#6B5022]" },
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#F8F6F1] p-7 sm:p-11 lg:p-14 text-[#171717]">
      <SlideMeta num="06" eyebrow="Service Coordination" tag="DEMO VISUAL" />

      <div className="my-auto space-y-8 py-4">
        <div className="max-w-3xl">
          <h2 className="font-serif text-3xl font-bold leading-[1.08] sm:text-4xl lg:text-[48px]">
            From Kitchen to Table —{" "}
            <span className="text-[#E87932]">Without Confusion.</span>
          </h2>
          <p className="mt-3 text-sm text-[#5C574F] sm:text-base">
            Every ready dish moves into a clearly labeled pickup state so staff immediately match the food to the exact table — reducing miscommunication and verbal shouting.
          </p>
        </div>

        {/* 5-Stage Pipeline */}
        <div className="grid gap-2.5 sm:grid-cols-5">
          {stages.map((s, i) => (
            <div key={s.label} className="relative flex items-center">
              <div className={`w-full rounded-2xl border p-4 shadow-xs ${s.bg}`}>
                <div className={`font-mono text-[10px] font-bold ${i === 2 || i === 3 ? "text-white/70" : "text-[#C49A55]"}`}>
                  {s.step}
                </div>
                <div className="mt-2 text-xs font-bold tracking-wide">{s.label}</div>
                <div className={`mt-1 text-[10px] ${i === 2 || i === 3 ? "text-white/80" : "text-[#6B665D]"}`}>{s.sub}</div>
              </div>
              {i < stages.length - 1 && (
                <ArrowRight className="absolute -right-2.5 z-10 hidden h-4 w-4 rounded-full bg-[#F8F6F1] text-[#C49A55] sm:block" />
              )}
            </div>
          ))}
        </div>

        {/* Split Kitchen <-> Waiter Visual */}
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#EAEAEA] bg-[#171717] p-6 text-white">
            <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-widest text-[#E87932]">
              <ChefHat className="h-4 w-4" />
              Kitchen Marks Ready
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-4">
              <div>
                <div className="font-serif text-2xl font-bold text-white">TABLE 04</div>
                <div className="text-[11px] text-emerald-200">#CH-104 • 2× Paneer Tikka, 1× Cold Coffee</div>
              </div>
              <span className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[10px] font-bold uppercase">Ready</span>
            </div>
            <p className="mt-3 text-xs text-neutral-300">
              One tap moves the ticket out of preparation into the dedicated pickup zone with clear table identification.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8D5B0] bg-white p-6">
            <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-widest text-[#8A6D3B]">
              <UserCheck className="h-4 w-4 text-[#E87932]" />
              Waiter Delivers with Clarity
            </div>
            <div className="mt-4 space-y-2.5">
              {[
                "Matches the prominent table number before picking up the tray",
                "Marks order COLLECTED (logs server name & collection time)",
                "Marks order SERVED after delivery — duplicate confirmations blocked",
              ].map((pt) => (
                <div key={pt} className="flex items-start gap-2.5 text-xs text-[#3F3B35]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#E5E1D8] pt-3 text-[11px] text-[#8A857C]">
        <span>Clear handoff timestamps keep service coordinated during peak hours.</span>
        <span className="font-semibold text-[#171717]">SLIDE 06 / 13</span>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 7: ADMIN DASHBOARD ---------------- */
export function Slide07AdminDashboard() {
  const kpis = [
    { label: "Today's Orders", value: "18", sub: "IST day window" },
    { label: "Revenue (Paid)", value: "₹14,680", sub: "Demo figures" },
    { label: "Pending Orders", value: "4", sub: "In kitchen queue" },
    { label: "Completed", value: "14", sub: "Served & closed" },
  ];
  const barHeights = [28, 42, 35, 58, 48, 72, 65, 84, 60, 76, 92, 68];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#121212] p-7 sm:p-11 lg:p-14 text-white">
      <SlideMeta num="07" eyebrow="Owner & Manager Command" dark tag="DEMO VISUAL" />

      <div className="my-auto grid gap-7 py-3 lg:grid-cols-12 lg:items-center">
        {/* Left Copy */}
        <div className="space-y-4 lg:col-span-4">
          <h2 className="font-serif text-3xl font-bold leading-[1.08] sm:text-4xl">
            Complete Control.{" "}
            <span className="text-[#C49A55]">One Dashboard.</span>
          </h2>
          <p className="text-sm leading-relaxed text-neutral-300">
            Check restaurant activity anytime — without constantly calling or asking staff for updates.
          </p>
          <div className="grid grid-cols-1 gap-2 pt-2 text-xs text-neutral-200">
            {[
              "Today's orders & collected revenue",
              "Pending & completed order counts",
              "Payment status tracking",
              "Table-wise order monitoring",
              "Daily & monthly sales trends",
              "Popular menu items & historical IST reports",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E87932]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Realistic Browser Dashboard Mockup */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#F8F6F1] text-[#171717] shadow-2xl">
            {/* Browser Bar */}
            <div className="flex items-center justify-between border-b border-[#EAEAEA] bg-[#171717] px-4 py-2 text-white">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-3 font-mono text-[10px] text-neutral-400">chatkara • owner dashboard (IST)</span>
              </div>
              <span className="rounded bg-[#C49A55]/20 px-2 py-0.5 text-[9px] font-bold text-[#E8C988]">SAMPLE DATA</span>
            </div>

            <div className="grid md:grid-cols-12">
              {/* Mini Sidebar */}
              <div className="hidden border-r border-white/10 bg-[#1B1B1B] p-3 text-[10px] text-neutral-300 md:col-span-2 md:block space-y-1.5">
                <div className="mb-3 font-serif text-xs font-bold tracking-wider text-white">CHATKARA</div>
                <div className="rounded bg-[#E87932] px-2 py-1.5 font-semibold text-white">Overview</div>
                <div className="px-2 py-1">Orders</div>
                <div className="px-2 py-1">Menu</div>
                <div className="px-2 py-1">Tables &amp; QR</div>
                <div className="px-2 py-1">Settings</div>
              </div>

              {/* Dashboard Body */}
              <div className="p-4 space-y-3 md:col-span-10">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {kpis.map((k) => (
                    <div key={k.label} className="rounded-xl border border-[#EAEAEA] bg-white p-2.5">
                      <div className="text-[9px] font-medium text-[#6B665D]">{k.label}</div>
                      <div className="mt-1 text-base font-bold text-[#171717]">{k.value}</div>
                      <div className="text-[9px] text-[#8A857C]">{k.sub}</div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-12">
                  {/* Chart Card */}
                  <div className="rounded-xl border border-[#EAEAEA] bg-white p-3 sm:col-span-7">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-[#171717]">Daily &amp; Monthly Sales Trend</span>
                      <TrendingUp className="h-3.5 w-3.5 text-[#E87932]" />
                    </div>
                    <div className="mt-3 flex h-24 items-end gap-1.5">
                      {barHeights.map((h, i) => (
                        <div key={i} className="flex-1 rounded-t bg-[#E87932]/85 transition-all" style={{ height: `${h}%` }} />
                      ))}
                    </div>
                    <div className="mt-1.5 flex justify-between font-mono text-[8px] text-[#8A857C]">
                      <span>10 AM</span>
                      <span>2 PM</span>
                      <span>6 PM</span>
                      <span>10 PM</span>
                    </div>
                  </div>

                  {/* Popular Items + Table Status */}
                  <div className="space-y-3 sm:col-span-5">
                    <div className="rounded-xl border border-[#EAEAEA] bg-white p-3">
                      <div className="text-[10px] font-bold text-[#171717]">Popular Menu Items</div>
                      <div className="mt-1.5 space-y-1 text-[10px]">
                        <div className="flex justify-between"><span>1. Paneer Tikka</span><span className="font-semibold">34 sold</span></div>
                        <div className="flex justify-between"><span>2. Butter Chicken</span><span className="font-semibold">29 sold</span></div>
                        <div className="flex justify-between"><span>3. Mango Lassi</span><span className="font-semibold">24 sold</span></div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#EAEAEA] bg-white p-3">
                      <div className="text-[10px] font-bold text-[#171717]">Table-Wise Monitoring</div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1 text-center text-[9px] font-bold">
                        <span className="rounded bg-emerald-50 py-1 text-emerald-700">T01 Free</span>
                        <span className="rounded bg-amber-50 py-1 text-amber-700">T03 Prep</span>
                        <span className="rounded bg-[#FDF1E8] py-1 text-[#E87932]">T04 Bill</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-neutral-500">
        <span>Numbers shown above are illustrative demo visuals — real reports calculate strictly from paid DB records.</span>
        <span className="font-semibold text-[#C49A55]">SLIDE 07 / 13</span>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 8: DIGITAL MENU MANAGEMENT ---------------- */
export function Slide08MenuManagement() {
  const capabilities = [
    { icon: Edit3, text: "Add & edit food items" },
    { icon: Wallet, text: "Change prices instantly" },
    { icon: ImageIcon, text: "Upload dish photographs" },
    { icon: Layers, text: "Manage categories" },
    { icon: ToggleLeft, text: "Mark items sold out / unavailable" },
    { icon: Receipt, text: "Update descriptions" },
    { icon: CheckCircle2, text: "Configure add-ons & variants" },
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#F8F6F1] p-7 sm:p-11 lg:p-14 text-[#171717]">
      <SlideMeta num="08" eyebrow="Menu Editor" tag="DEMO VISUAL" />

      <div className="my-auto grid gap-8 py-4 lg:grid-cols-12 lg:items-center">
        {/* Left Editor Mockup */}
        <div className="lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-12 items-center">
            <div className="rounded-2xl border border-[#EAEAEA] bg-white p-5 shadow-lg sm:col-span-7 space-y-3">
              <div className="flex items-center justify-between border-b border-[#F3F1EB] pb-2">
                <span className="text-xs font-bold text-[#171717]">Edit Menu Item</span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">Available</span>
              </div>
              <div className="flex items-center gap-3">
                <img src="/images/menu/paneer-tikka.jpg" alt="Smoked Paneer Tikka" className="h-14 w-14 rounded-xl object-cover border border-[#EAEAEA]" />
                <div className="min-w-0 flex-1">
                  <div className="rounded-lg border border-[#EAEAEA] bg-[#FAF9F5] px-2.5 py-1.5 text-xs font-semibold">
                    Smoked Paneer Tikka
                  </div>
                  <div className="mt-1 text-[10px] text-[#8A857C]">Category: Starters • Veg</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-[#8A857C]">Price</div>
                  <div className="mt-0.5 rounded-lg border border-[#E87932] bg-[#FDF1E8] px-2.5 py-1.5 font-bold text-[#171717]">
                    ₹360
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-[#8A857C]">Variants</div>
                  <div className="mt-0.5 rounded-lg border border-[#EAEAEA] bg-[#FAF9F5] px-2.5 py-1.5 font-medium">
                    Regular / Large
                  </div>
                </div>
              </div>
              <div className="rounded-lg bg-[#171717] py-2 text-center text-[11px] font-semibold text-white">
                Save Changes → Syncs to QR Menu
              </div>
            </div>

            <div className="flex flex-col items-center justify-center sm:col-span-5">
              <div className="mb-2 hidden items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[#E87932] sm:flex">
                Instant Update <ArrowRight className="h-3 w-3" />
              </div>
              <div className="w-full overflow-hidden rounded-2xl border-2 border-[#C49A55]/50 bg-white shadow-lg">
                <img src="/images/menu/paneer-tikka.jpg" alt="Live QR menu preview" className="h-28 w-full object-cover" />
                <div className="p-3">
                  <div className="text-[8px] font-bold uppercase tracking-widest text-[#C49A55]">Live on Table QR</div>
                  <div className="mt-0.5 font-serif text-sm font-bold">Smoked Paneer Tikka</div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#E87932]">₹360</span>
                    <span className="rounded bg-[#171717] px-2 py-0.5 text-[9px] font-semibold text-white">+ Add</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Text */}
        <div className="space-y-5 lg:col-span-5">
          <h2 className="font-serif text-3xl font-bold leading-[1.08] sm:text-4xl">
            Your Menu. <span className="text-[#E87932]">Always Up to Date.</span>
          </h2>
          <p className="text-sm text-[#5C574F]">
            Routine menu edits are saved straight to the database and reflected on customer QR menus immediately — <strong>no code editing or website rebuild needed.</strong>
          </p>
          <div className="grid gap-2.5 sm:grid-cols-1">
            {capabilities.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.text} className="flex items-center gap-3 text-xs font-medium text-[#2F2C27]">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white text-[#E87932]">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span>{c.text}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#E5E1D8] pt-3 text-[11px] text-[#8A857C]">
        <span>Sold-out switches prevent guests from ordering unavailable items.</span>
        <span className="font-semibold text-[#171717]">SLIDE 08 / 13</span>
      </div>
    </div>
  );
}

/* ---------------- SLIDE 9: PAYMENT MANAGEMENT ---------------- */
export function Slide09Payments() {
  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#121212] p-7 sm:p-11 lg:p-14 text-white">
      <SlideMeta num="09" eyebrow="Payments & Billing" dark tag="CONFIGURABLE / DEMO" />

      <div className="my-auto space-y-7 py-4">
        <div className="max-w-3xl">
          <h2 className="font-serif text-3xl font-bold leading-[1.08] sm:text-5xl">
            Simple Ordering.{" "}
            <span className="text-[#C49A55]">Organized Payments.</span>
          </h2>
          <p className="mt-3 text-sm text-neutral-300">
            Two distinct QR systems keep table identification completely separate from payment collection — transparent, auditable, and easy for staff.
          </p>
        </div>

        {/* Distinct QR Systems */}
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-white/12 bg-[#1B1B1D] p-6">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#E87932]">
                <QrCode className="h-4 w-4" />
                System A — Table Order QR
              </div>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[9px] font-semibold">ORDERING</span>
            </div>
            <p className="mt-3 text-sm text-neutral-200">
              Placed on each table (Table 01, 02, 03…). Opens the digital menu and tags the exact table automatically.
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-[11px] text-neutral-300">
              <Smartphone className="h-4 w-4 text-[#E87932]" />
              Used only to browse dishes &amp; submit orders — never collects funds.
            </div>
          </div>

          <div className="rounded-2xl border border-[#C49A55]/45 bg-[#1E1A14] p-6">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C49A55]">
                <CreditCard className="h-4 w-4" />
                System B — Payment QR &amp; Settlement
              </div>
              <span className="rounded-full border border-[#C49A55]/40 bg-[#C49A55]/15 px-2.5 py-0.5 text-[9px] font-bold text-[#E8C988]">CONFIGURABLE</span>
            </div>
            <p className="mt-3 text-sm text-neutral-200">
              Separate configurable UPI QR &amp; checkout billing options managed in Owner Settings. Online gateway architecture (Razorpay) stays in demo mode until live keys are configured and tested.
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#C49A55]/30 bg-black/30 px-3 py-2 text-[11px] text-[#E8C988]">
              <ShieldCheck className="h-4 w-4" />
              Unverified online payments are never marked as paid.
            </div>
          </div>
        </div>

        {/* 5 Payment Pillars */}
        <div className="grid gap-3 sm:grid-cols-5">
          {[
            { icon: CreditCard, title: "Online Payments", note: "Gateway-ready (configurable)" },
            { icon: QrCode, title: "UPI Support", note: "Subject to configuration" },
            { icon: Wallet, title: "Pay at Counter", note: "Starts PENDING until settled" },
            { icon: Bell, title: "Status Tracking", note: "Pending / Paid / Failed / Refunded" },
            { icon: Receipt, title: "Transaction Logs", note: "Receipts & audit records" },
          ].map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="rounded-xl border border-white/10 bg-[#1A1A1B] p-3.5">
                <Icon className="h-4 w-4 text-[#E87932]" />
                <div className="mt-2 text-xs font-semibold text-white">{p.title}</div>
                <div className="mt-0.5 text-[10px] text-neutral-400">{p.note}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-neutral-500">
        <span>Demo mode uses clearly labeled simulated confirmations — no real money is debited.</span>
        <span className="font-semibold text-[#C49A55]">SLIDE 09 / 13</span>
      </div>
    </div>
  );
}
