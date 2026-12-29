"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Grid2X2,
  Maximize2,
  Minimize2,
  Printer,
  X,
  Mail,
  Globe,
  Phone,
  QrCode,
  ArrowUpRight,
} from "lucide-react";
import {
  Slide01Cover,
  Slide02Problem,
  Slide03Solution,
  Slide04QrOrdering,
  Slide05Kds,
} from "./slides/SlidesPart1";
import {
  Slide06WaiterHandoff,
  Slide07AdminDashboard,
  Slide08MenuManagement,
  Slide09Payments,
} from "./slides/SlidesPart2";
import {
  Slide10Benefits,
  Slide11Workflow,
  Slide12Packages,
  Slide13Cta,
} from "./slides/SlidesPart3";

interface SlideDef {
  id: number;
  title: string;
  section: string;
  dark: boolean;
  render: (openDemo: () => void) => React.ReactNode;
}

const SLIDES: SlideDef[] = [
  { id: 1, title: "Cover", section: "Introduction", dark: true, render: () => <Slide01Cover /> },
  { id: 2, title: "The Restaurant Problem", section: "Challenge", dark: false, render: () => <Slide02Problem /> },
  { id: 3, title: "The Solution", section: "Platform", dark: true, render: () => <Slide03Solution /> },
  { id: 4, title: "Customer QR Ordering", section: "Guest Flow", dark: false, render: () => <Slide04QrOrdering /> },
  { id: 5, title: "Smart Kitchen Display", section: "Kitchen", dark: true, render: () => <Slide05Kds /> },
  { id: 6, title: "Waiter Handoff", section: "Coordination", dark: false, render: () => <Slide06WaiterHandoff /> },
  { id: 7, title: "Admin Dashboard", section: "Control", dark: true, render: () => <Slide07AdminDashboard /> },
  { id: 8, title: "Digital Menu Management", section: "Catalog", dark: false, render: () => <Slide08MenuManagement /> },
  { id: 9, title: "Payment Management", section: "Billing", dark: true, render: () => <Slide09Payments /> },
  { id: 10, title: "Business Benefits", section: "Impact", dark: false, render: () => <Slide10Benefits /> },
  { id: 11, title: "How It Works", section: "Workflow", dark: true, render: () => <Slide11Workflow /> },
  { id: 12, title: "Packages", section: "Pricing", dark: false, render: () => <Slide12Packages /> },
  { id: 13, title: "Final Call to Action", section: "Get Started", dark: true, render: (openDemo) => <Slide13Cta onBookDemo={openDemo} /> },
];

export function PresentationDeck() {
  const [index, setIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  const total = SLIDES.length;
  const current = SLIDES[index];

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(total - 1, next));
      setIndex(clamped);
    },
    [total]
  );

  const goNext = useCallback(() => goTo(index + 1), [goTo, index]);
  const goPrev = useCallback(() => goTo(index - 1), [goTo, index]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await (rootRef.current || document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in embedded previews
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (demoModalOpen || gridOpen) {
        if (e.key === "Escape") {
          setDemoModalOpen(false);
          setGridOpen(false);
        }
        return;
      }
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "Home") {
        e.preventDefault();
        goTo(0);
      } else if (e.key === "End") {
        e.preventDefault();
        goTo(total - 1);
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === "g") {
        setGridOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [demoModalOpen, gridOpen, goNext, goPrev, goTo, total, toggleFullscreen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 55) {
      if (delta < 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  return (
    <div ref={rootRef} className="min-h-screen w-full bg-[#09090A] text-white">
      {/* Interactive Screen Viewer */}
      <div className="presentation-screen-only flex min-h-screen flex-col">
        {/* Top Minimal Presenter Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-[#0F0F10]/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-white hover:text-[#E87932] transition-colors shrink-0"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#C49A55]/50 bg-[#E87932] font-serif text-sm text-white">
                C
              </span>
              <span className="hidden sm:inline">CHATKARA × VELTRX</span>
            </Link>
            <span className="hidden h-4 w-px bg-white/15 sm:block" />
            <div className="truncate text-xs text-neutral-300">
              <span className="font-mono font-bold text-[#C49A55]">
                {String(current.id).padStart(2, "0")} / {total}
              </span>
              <span className="mx-2 text-neutral-600">—</span>
              <span className="font-medium text-white">{current.title}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setGridOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 text-[11px] font-medium text-neutral-200 hover:bg-white/10 cursor-pointer"
              title="All slides (G)"
            >
              <Grid2X2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Slides</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 text-[11px] font-medium text-neutral-200 hover:bg-white/10 cursor-pointer"
              title="Print / Save PDF"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 text-[11px] font-medium text-neutral-200 hover:bg-white/10 cursor-pointer"
              title="Fullscreen (F)"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{isFullscreen ? "Exit" : "Fullscreen"}</span>
            </button>
          </div>
        </header>

        {/* Main 16:9 Widescreen Stage */}
        <main
          className="flex flex-1 items-center justify-center p-3 sm:p-5 lg:p-6"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="relative w-full max-w-[1360px] overflow-hidden rounded-2xl border border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.65)] lg:aspect-video">
            <div
              key={current.id}
              className="animate-slide-in h-full w-full lg:overflow-y-auto"
            >
              {current.render(() => setDemoModalOpen(true))}
            </div>
          </div>
        </main>

        {/* Bottom Navigation & Progress Rail */}
        <footer className="shrink-0 border-t border-white/10 bg-[#0F0F10]/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3">
            {/* Progress Segments */}
            <div className="flex flex-1 items-center gap-1 min-w-[180px]" role="tablist" aria-label="Slide progress">
              {SLIDES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Slide ${s.id}: ${s.title}`}
                  title={`${String(s.id).padStart(2, "0")}. ${s.title}`}
                  onClick={() => goTo(i)}
                  className={`h-1.5 flex-1 rounded-full transition-all cursor-pointer ${
                    i === index
                      ? "bg-[#E87932]"
                      : i < index
                      ? "bg-[#C49A55]/75 hover:bg-[#C49A55]"
                      : "bg-white/15 hover:bg-white/30"
                  }`}
                />
              ))}
            </div>

            {/* Prev / Next Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                disabled={index === 0}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/12 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={index === total - 1}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#E87932] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#D46722] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* All-13-Slides Print View (PDF Export) */}
      <div className="presentation-print-only">
        {SLIDES.map((s) => (
          <div key={s.id} className="presentation-print-page">
            {s.render(() => {})}
          </div>
        ))}
      </div>

      {/* Slide Overview Grid Modal */}
      {gridOpen && (
        <div
          className="presentation-screen-only fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setGridOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/15 bg-[#141415] p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold">Presentation Overview</h3>
                <p className="text-xs text-neutral-400">Jump directly to any of the 13 slides</p>
              </div>
              <button
                type="button"
                onClick={() => setGridOpen(false)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close overview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {SLIDES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    goTo(i);
                    setGridOpen(false);
                  }}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    i === index
                      ? "border-[#E87932] bg-[#E87932]/15"
                      : "border-white/10 bg-white/5 hover:border-[#C49A55]/60"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#C49A55]">
                      {String(s.id).padStart(2, "0")}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-neutral-400">
                      {s.section}
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-white">{s.title}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Book Personalized Demo Modal (Placeholders Only — Honest) */}
      {demoModalOpen && (
        <div
          className="presentation-screen-only fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setDemoModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#C49A55]/40 bg-[#141415] p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C49A55]">
                  Powered by VELTRX
                </div>
                <h3 className="mt-1 font-serif text-2xl font-bold">Book a Personalized Demo</h3>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-neutral-300">
              Replace the placeholders below with your official VELTRX contact details before sharing this deck with restaurant owners.
            </p>
            <div className="mt-5 space-y-2.5 text-xs">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                <Mail className="h-4 w-4 text-[#E87932]" />
                <span className="font-mono">[YOUR BUSINESS EMAIL]</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                <Globe className="h-4 w-4 text-[#E87932]" />
                <span className="font-mono">[YOUR WEBSITE]</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                <Phone className="h-4 w-4 text-[#E87932]" />
                <span className="font-mono">[YOUR BUSINESS PHONE]</span>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/t/chk-bandra-t03"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E87932] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#D46722]"
              >
                <QrCode className="h-4 w-4" />
                Live Table 03 QR
              </Link>
              <Link
                href="/login"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                Open App Portals
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
