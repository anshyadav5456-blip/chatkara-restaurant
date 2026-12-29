"use client";

import React from "react";
import { cn, labelize } from "@/lib/utils";
import { X, Loader2, Inbox } from "lucide-react";

export function BrandLogo({
  dark = false,
  compact = false,
}: {
  dark?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-serif text-lg font-bold tracking-tight",
          dark
            ? "border-[#C49A55]/50 bg-[#E87932] text-white"
            : "border-[#C49A55]/40 bg-[#171717] text-[#C49A55]"
        )}
      >
        C
      </div>
      {!compact && (
        <div className="leading-none">
          <div
            className={cn(
              "font-serif text-[17px] font-bold tracking-[0.06em]",
              dark ? "text-white" : "text-[#171717]"
            )}
          >
            CHATKARA
          </div>
          <div
            className={cn(
              "mt-0.5 text-[9.5px] font-medium uppercase tracking-[0.22em]",
              dark ? "text-[#C49A55]" : "text-[#8A6D3B]"
            )}
          >
            Restaurant OS
          </div>
        </div>
      )}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "gold";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary: "bg-[#E87932] text-white hover:bg-[#D46722] shadow-sm",
    secondary: "bg-[#171717] text-white hover:bg-[#2a2a2a] shadow-sm",
    outline: "border border-[#EAEAEA] bg-white text-[#171717] hover:bg-[#F8F6F1]",
    ghost: "bg-transparent text-[#525252] hover:bg-[#EFEBE1] hover:text-[#171717]",
    danger: "bg-red-600 text-white hover:bg-red-700",
    gold: "bg-[#C49A55] text-white hover:bg-[#AF8643]",
  };
  const sizes = {
    sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
    md: "h-9.5 px-4 text-sm rounded-lg gap-2",
    lg: "h-11 px-6 text-sm rounded-xl gap-2",
    icon: "h-9 w-9 rounded-lg justify-center",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87932]/40 disabled:pointer-events-none disabled:opacity-50 cursor-pointer whitespace-nowrap",
        variants[variant],
        sizes[size],
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[#EAEAEA] bg-white shadow-[0_1px_2px_rgba(23,23,23,0.03)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-9.5 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 text-sm text-[#171717] placeholder:text-[#9A958C] transition-colors focus:border-[#E87932] focus:outline-none focus:ring-2 focus:ring-[#E87932]/15",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#171717] placeholder:text-[#9A958C] transition-colors focus:border-[#E87932] focus:outline-none focus:ring-2 focus:ring-[#E87932]/15",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9.5 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 text-sm text-[#171717] transition-colors focus:border-[#E87932] focus:outline-none focus:ring-2 focus:ring-[#E87932]/15",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({
  className,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("mb-1.5 block text-xs font-medium text-[#525252]", className)}
      {...props}
    >
      {children}
    </label>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "success" | "warning" | "error" | "orange" | "gold" | "dark" | "info";
  className?: string;
}) {
  const tones = {
    neutral: "bg-[#F3F1EB] text-[#525252] border-[#E5E2D9]",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    error: "bg-red-50 text-red-700 border-red-200",
    orange: "bg-[#FDF1E8] text-[#C85A17] border-[#F6D3BA]",
    gold: "bg-[#FBF6EC] text-[#8A6D3B] border-[#E8D5B0]",
    dark: "bg-[#171717] text-white border-[#171717]",
    info: "bg-sky-50 text-sky-700 border-sky-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = (status || "").toUpperCase();
  const toneMap: Record<string, "neutral" | "success" | "warning" | "error" | "orange" | "gold" | "dark" | "info"> = {
    NEW: "orange",
    ACCEPTED: "info",
    PREPARING: "warning",
    READY: "success",
    COLLECTED: "info",
    OUT_FOR_DELIVERY: "info",
    SERVED: "success",
    DELIVERED: "success",
    COMPLETED: "success",
    CANCELLED: "error",
    PAID: "success",
    PENDING: "warning",
    FAILED: "error",
    REFUNDED: "error",
    AVAILABLE: "success",
    OCCUPIED: "dark",
    ORDER_PENDING: "orange",
    BILL_PENDING: "warning",
    RESERVED: "gold",
    CONFIRMED: "info",
    SEATED: "dark",
    NO_SHOW: "error",
    OPEN: "error",
    IN_PROGRESS: "warning",
    RESOLVED: "success",
    ACTIVE: "success",
    TRIAL: "gold",
    SUSPENDED: "error",
    APPROVED: "success",
    REJECTED: "error",
    ASSIGNED: "info",
    UNASSIGNED: "warning",
    REGULAR: "neutral",
    SILVER: "info",
    GOLD: "gold",
    PLATINUM: "dark",
  };
  return <Badge tone={toneMap[s] ?? "neutral"}>{labelize(s)}</Badge>;
}

export function VegIndicator({ isVeg }: { isVeg: boolean | number }) {
  const veg = Boolean(isVeg);
  return (
    <span
      title={veg ? "Vegetarian" : "Non-Vegetarian"}
      className={cn(
        "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border",
        veg ? "border-emerald-600" : "border-red-600"
      )}
    >
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          veg ? "bg-emerald-600" : "bg-red-600"
        )}
      />
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-lg bg-[#EAE6DC]", className)}
    />
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DEDAD0] bg-[#FAF9F5] px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#EFEBE1] text-[#8A6D3B]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-[#171717]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#6B665D]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/50 p-4 backdrop-blur-[2px]">
      <div
        className={cn(
          "animate-fade-in max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-[#EAEAEA] bg-white shadow-xl",
          maxWidth
        )}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#EAEAEA] bg-white px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#171717]">{title}</h2>
            {description && (
              <p className="mt-0.5 text-xs text-[#6B665D]">{description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[#737373] hover:bg-[#F3F1EB] hover:text-[#171717] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-serif text-2xl font-bold tracking-tight text-[#171717]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-[#6B665D]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
