"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  LayoutDashboard,
  ReceiptText,
  ChefHat,
  CreditCard,
  Grid2X2,
  UtensilsCrossed,
  BarChart3,
  Users,
  Bell,
  GitBranch,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from "lucide-react";
import { BrandLogo, Badge } from "@/components/ui/primitives";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, roles: ["OWNER", "MANAGER"] },
  { href: "/dashboard/orders", label: "Orders Desk", icon: ReceiptText, roles: ["OWNER", "MANAGER", "CASHIER"] },
  { href: "/dashboard/kds", label: "Kitchen Display", icon: ChefHat, roles: ["OWNER", "MANAGER", "KITCHEN"] },
  { href: "/dashboard/pos", label: "Cashier / POS", icon: CreditCard, roles: ["OWNER", "MANAGER", "CASHIER"] },
  { href: "/dashboard/menu", label: "Menu Editor", icon: UtensilsCrossed, roles: ["OWNER", "MANAGER"] },
  { href: "/dashboard/tables", label: "Tables & QR", icon: Grid2X2, roles: ["OWNER", "MANAGER"] },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3, roles: ["OWNER", "MANAGER"] },
  { href: "/dashboard/staff", label: "Staff & Shifts", icon: Users, roles: ["OWNER", "MANAGER"] },
  { href: "/dashboard/branches", label: "Branches", icon: GitBranch, roles: ["OWNER"] },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell, roles: ["OWNER", "MANAGER", "KITCHEN", "CASHIER"] },
  { href: "/dashboard/settings", label: "Settings & UPI QR", icon: Settings, roles: ["OWNER"] },
];

function isRouteAllowedForRole(pathname: string, role: Role): boolean {
  if (role === "SUPER_ADMIN") return false;
  if (role === "OWNER") return pathname.startsWith("/dashboard");
  if (role === "MANAGER") return pathname.startsWith("/dashboard") && !pathname.startsWith("/dashboard/settings") && !pathname.startsWith("/dashboard/branches");
  if (role === "KITCHEN") return pathname.startsWith("/dashboard/kds") || pathname.startsWith("/dashboard/notifications");
  if (role === "CASHIER") return pathname.startsWith("/dashboard/pos") || pathname.startsWith("/dashboard/orders") || pathname.startsWith("/dashboard/notifications");
  return false;
}

interface UserInfo {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  restaurantName: string | null;
  activeBranchId: string | null;
}

export function DashboardShell({
  user,
  children,
}: {
  user: UserInfo;
  branches?: { id: string; name: string; city: string; code: string }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [syncMode, setSyncMode] = useState<"connecting" | "live" | "polling">("connecting");

  const homeRoute = user.role === "OWNER" ? "/dashboard" : "/dashboard/orders";
  const allowedHere = isRouteAllowedForRole(pathname, user.role);

  useEffect(() => {
    if (!allowedHere) {
      router.replace(homeRoute);
    }
  }, [allowedHere, homeRoute, router]);

  useEffect(() => {
    const es = new EventSource("/api/sse", { withCredentials: true });
    es.onopen = () => setSyncMode("live");
    es.addEventListener("ready", () => setSyncMode("live"));
    es.addEventListener("update", (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data);
        setSyncMode("live");
        if (data.type === "order.created") {
          toast.success(`New Order ${data.orderNumber}`, {
            description: `${String(data.payload?.orderType || "").replace("_", " ")} received live`,
          });
        }
        window.dispatchEvent(new CustomEvent("chatkara-sse", { detail: data }));
      } catch {
        // ignore parse error
      }
    });
    es.onerror = () => setSyncMode("polling");
    const fallbackTimer = setTimeout(() => {
      if (es.readyState !== EventSource.OPEN) {
        setSyncMode((prev) => (prev === "connecting" ? "polling" : prev));
      }
    }, 3500);
    const poll = setInterval(() => {
      if (es.readyState !== EventSource.OPEN) {
        window.dispatchEvent(new CustomEvent("chatkara-sse", { detail: { type: "poll.refresh" } }));
      }
    }, 20000);
    return () => {
      clearTimeout(fallbackTimer);
      clearInterval(poll);
      es.close();
    };
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    const target =
      user.role === "OWNER"
        ? "/owner/login"
        : user.role === "MANAGER"
        ? "/manager/login"
        : user.role === "KITCHEN"
        ? "/kitchen/login"
        : "/login";
    router.push(target);
    router.refresh();
  };

  const visibleNav = NAV_ITEMS.filter((it) => it.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-[#F8F6F1] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Focused Sidebar */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col bg-[#171717] text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Link href={homeRoute} onClick={() => setSidebarOpen(false)}>
            <BrandLogo dark />
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-neutral-400 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5">
          <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
            {user.role === "OWNER" ? "Owner Dashboard" : "Manager Desk"}
          </div>
          <div className="space-y-1">
            {visibleNav.map((item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-[#E87932] text-white shadow-sm"
                      : "text-neutral-300 hover:bg-white/8 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Footer Quick Link & Profile */}
        <div className="border-t border-white/10 p-3 space-y-2">
          <Link
            href="/t/chk-bandra-t03"
            target="_blank"
            className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs text-neutral-300 hover:bg-white/10 hover:text-white"
          >
            <span>Open Customer QR Menu</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">{user.fullName}</div>
              <div className="truncate text-[10px] text-[#C49A55]">{ROLE_LABELS[user.role]}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-red-400 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#EAEAEA] bg-white/95 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-[#EAEAEA] p-2 text-[#171717] hover:bg-[#F8F6F1] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[#171717]">
                {user.restaurantName || "Chatkara Restaurant"}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#6B665D]">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-medium",
                    syncMode === "live"
                      ? "text-emerald-700"
                      : syncMode === "polling"
                      ? "text-sky-700"
                      : "text-amber-700"
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      syncMode === "live"
                        ? "bg-emerald-500 animate-pulse"
                        : syncMode === "polling"
                        ? "bg-sky-500"
                        : "bg-amber-500"
                    )}
                  />
                  {syncMode === "live"
                    ? "Live Sync"
                    : syncMode === "polling"
                    ? "Auto-Sync"
                    : "Connecting…"}
                </span>
                <span>•</span>
                <Badge tone="gold" className="text-[10px] py-0">DEMO DATA</Badge>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge tone={user.role === "OWNER" ? "dark" : "warning"}>
              {ROLE_LABELS[user.role]}
            </Badge>
            <button
              onClick={handleLogout}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium text-[#525252] hover:bg-[#F8F6F1] hover:text-[#171717] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-6">
          {allowedHere ? children : null}
        </main>
      </div>
    </div>
  );
}
