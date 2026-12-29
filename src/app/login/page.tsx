import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardList, QrCode, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Workspace Access — Chatkara Restaurant",
  robots: { index: false, follow: false },
};

export default function LoginGatewayPage() {
  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#171717] flex flex-col">
      <header className="border-b border-[#EAEAEA] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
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

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C49A55]">
            Chatkara Restaurant
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">
            Choose Your Workspace
          </h1>
          <p className="mt-2 text-sm text-[#6B665D]">
            One Owner, one Manager, and direct Customer QR Ordering. No customer account required.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {/* Owner Portal */}
          <Link
            href="/owner/login"
            className="group flex flex-col justify-between rounded-2xl border border-[#EAEAEA] bg-[#171717] p-6 text-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#C49A55]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="mt-5 font-serif text-2xl font-bold">Owner Portal</h2>
              <p className="mt-2 text-xs leading-relaxed text-neutral-300">
                Revenue &amp; profit analytics (IST), orders, menu pricing, table QR codes, opening hours &amp; UPI payment QR settings.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-[#C49A55] group-hover:translate-x-0.5 transition-transform">
              Owner Login <ArrowRight className="h-4 w-4" />
            </div>
          </Link>

          {/* Manager Portal */}
          <Link
            href="/manager/login"
            className="group flex flex-col justify-between rounded-2xl border border-[#EAEAEA] bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#E87932] hover:shadow-lg"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FDF1E8] text-[#E87932]">
                <ClipboardList className="h-5 w-5" />
              </div>
              <h2 className="mt-5 font-serif text-2xl font-bold text-[#171717]">Manager Desk</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#6B665D]">
                Accept &amp; update live orders, mark ready/collected/served, confirm counter payments, edit menu items &amp; manage table QRs.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-[#E87932] group-hover:translate-x-0.5 transition-transform">
              Manager Login <ArrowRight className="h-4 w-4" />
            </div>
          </Link>

          {/* Customer QR Ordering */}
          <Link
            href="/t/chk-bandra-t03"
            className="group flex flex-col justify-between rounded-2xl border border-[#E8D5B0] bg-[#FBF6EC] p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C49A55] hover:shadow-lg"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E87932] text-white">
                <QrCode className="h-5 w-5" />
              </div>
              <h2 className="mt-5 font-serif text-2xl font-bold text-[#171717]">Customer QR Menu</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#6B665D]">
                Scan table QR, browse dishes with variants &amp; add-ons, pay via Demo UPI QR or Pay at Counter, and track orders live.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-[#8A6D3B] group-hover:translate-x-0.5 transition-transform">
              Open Table 03 QR <ArrowRight className="h-4 w-4" />
            </div>
          </Link>
        </div>

        <div className="mt-8 text-center text-xs text-[#6B665D]">
          <Link href="/menu" className="hover:text-[#171717] underline underline-offset-4">
            Browse general digital menu (Takeaway &amp; Delivery)
          </Link>
        </div>
      </main>
    </div>
  );
}
