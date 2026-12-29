"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  X,
  Clock,
  Flame,
  MapPin,
  CreditCard,
  Wallet,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  BrandLogo,
  Button,
  Badge,
  VegIndicator,
  Input,
  Textarea,
  Label,
  Modal,
  Skeleton,
} from "@/components/ui/primitives";
import { cn, formatINR, roundMoney } from "@/lib/utils";

interface Variant {
  id: string;
  name: string;
  price_delta: number;
  is_default: number;
}
interface Addon {
  id: string;
  name: string;
  price: number;
}
interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  image_url: string;
  price: number;
  is_veg: number;
  spice_level: string;
  prep_time_min: number;
  allergens: string;
  ingredients_info: string;
  is_featured: number;
  is_sold_out: number;
  variants: Variant[];
  addons: Addon[];
}
interface CartEntry {
  key: string;
  item: MenuItem;
  variant: Variant | null;
  addons: Addon[];
  quantity: number;
  instructions: string;
  unitTotal: number;
}

export function DigitalMenuClient({
  tableToken,
  initialSlug = "chatkara",
}: {
  tableToken?: string;
  initialSlug?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tableInfo, setTableInfo] = useState<{
    id: string;
    table_number: string;
    label: string;
    section: string;
    restaurant_id: string;
    branch_id: string;
    restaurant_name: string;
    branch_name: string;
  } | null>(null);
  const [restaurant, setRestaurant] = useState<{ id: string; name: string; tagline: string } | null>(null);
  const [branches, setBranches] = useState<{ id: string; name: string; city: string }[]>([]);
  const [activeBranchId, setActiveBranchId] = useState<string>("");
  const [settings, setSettings] = useState({
    tax_rate_percent: 5,
    service_charge_percent: 2.5,
    delivery_fee: 49,
    free_delivery_above: 799,
    packaging_fee: 25,
    demo_payments_enabled: 1,
    upi_id: "chatkara.bandra@upi",
    upi_qr_image_url: "" as string | null,
    payment_qr_note: "Scan with any UPI app. Demo mode — no real debit is made.",
    opening_hours: "10:00 - 23:30",
  });
  const [showWelcome, setShowWelcome] = useState(Boolean(tableToken));
  const [categories, setCategories] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);

  // Filters
  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [vegOnly, setVegOnly] = useState(false);
  const [search, setSearch] = useState("");

  // Customization modal
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [chosenVariant, setChosenVariant] = useState<Variant | null>(null);
  const [chosenAddons, setChosenAddons] = useState<string[]>([]);
  const [itemNote, setItemNote] = useState("");
  const [itemQty, setItemQty] = useState(1);

  // Cart & Checkout
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderType, setOrderType] = useState<"DINE_IN" | "TAKEAWAY" | "DELIVERY">(
    tableToken ? "DINE_IN" : "TAKEAWAY"
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"PAY_AT_COUNTER" | "UPI_QR" | "RAZORPAY_DEMO">("PAY_AT_COUNTER");
  const [submitting, setSubmitting] = useState(false);

  // Auto-dismiss QR animated welcome after 1.8s (instant if prefers-reduced-motion)
  useEffect(() => {
    if (!showWelcome) return;
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ms = reduced ? 600 : 1850;
    const timer = setTimeout(() => setShowWelcome(false), ms);
    return () => clearTimeout(timer);
  }, [showWelcome]);

  const loadData = async (branchOverride?: string) => {
    setLoading(true);
    setError(null);
    try {
      let restIdParam = "";
      let branchParam = branchOverride || "";

      if (tableToken) {
        const tRes = await fetch(`/api/public/table/${encodeURIComponent(tableToken)}`);
        const tData = await tRes.json();
        if (!tRes.ok) {
          setError(tData.error || "Invalid QR table link");
          setLoading(false);
          return;
        }
        setTableInfo(tData.table);
        restIdParam = tData.table.restaurant_id;
        branchParam = tData.table.branch_id;
        setOrderType("DINE_IN");
      }

      const qs = new URLSearchParams();
      if (restIdParam) qs.set("restaurantId", restIdParam);
      else qs.set("slug", initialSlug);
      if (branchParam) qs.set("branchId", branchParam);

      const mRes = await fetch(`/api/public/menu?${qs.toString()}`);
      const mData = await mRes.json();
      if (!mRes.ok) {
        setError(mData.error || "Failed to load menu");
        return;
      }
      setRestaurant(mData.restaurant);
      setBranches(mData.branches || []);
      setActiveBranchId(mData.activeBranchId || "");
      if (mData.settings) setSettings(mData.settings);
      setCategories(mData.categories || []);
      setItems(mData.items || []);
    } catch {
      setError("Network error while loading digital menu");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableToken, initialSlug]);

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (selectedCat !== "ALL" && it.category_id !== selectedCat) return false;
      if (vegOnly && !it.is_veg) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !it.name.toLowerCase().includes(q) &&
          !it.description.toLowerCase().includes(q) &&
          !(it.ingredients_info || "").toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [items, selectedCat, vegOnly, search]);

  const openCustomize = (item: MenuItem) => {
    if (item.is_sold_out) {
      toast.error("This dish is currently sold out.");
      return;
    }
    setActiveItem(item);
    setChosenVariant(item.variants.find((v) => v.is_default === 1) ?? item.variants[0] ?? null);
    setChosenAddons([]);
    setItemNote("");
    setItemQty(1);
  };

  const addToCart = () => {
    if (!activeItem) return;
    const selectedAddons = activeItem.addons.filter((a) => chosenAddons.includes(a.id));
    const unitTotal = roundMoney(
      activeItem.price +
        (chosenVariant?.price_delta ?? 0) +
        selectedAddons.reduce((s, a) => s + a.price, 0)
    );
    const key = `${activeItem.id}|${chosenVariant?.id || ""}|${chosenAddons.sort().join(",")}|${itemNote.trim()}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + itemQty };
        return next;
      }
      return [...prev, { key, item: activeItem, variant: chosenVariant, addons: selectedAddons, quantity: itemQty, instructions: itemNote.trim(), unitTotal }];
    });
    toast.success(`Added ${activeItem.name} to cart`);
    setActiveItem(null);
  };

  const quickAdd = (item: MenuItem) => {
    if (item.variants.length > 0 || item.addons.length > 0) {
      openCustomize(item);
      return;
    }
    if (item.is_sold_out) return;
    const key = `${item.id}|||`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { key, item, variant: null, addons: [], quantity: 1, instructions: "", unitTotal: item.price }];
    });
    toast.success(`Added ${item.name}`);
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const subtotal = roundMoney(cart.reduce((s, c) => s + c.unitTotal * c.quantity, 0));
  const discount =
    promoCode.trim().toUpperCase() === "CHATKARA10"
      ? roundMoney(subtotal * 0.1)
      : promoCode.trim().toUpperCase() === "WELCOME100" && subtotal >= 500
      ? 100
      : 0;
  const taxable = Math.max(0, roundMoney(subtotal - discount));
  const tax = roundMoney((taxable * (settings.tax_rate_percent || 5)) / 100);
  const serviceCharge = orderType === "DINE_IN" ? roundMoney((taxable * (settings.service_charge_percent || 0)) / 100) : 0;
  const packagingFee = orderType === "DINE_IN" ? 0 : settings.packaging_fee || 25;
  const deliveryFee =
    orderType === "DELIVERY" && taxable > 0 && taxable < (settings.free_delivery_above || 799)
      ? settings.delivery_fee || 49
      : 0;
  const grandTotal = roundMoney(taxable + tax + serviceCharge + packagingFee + deliveryFee);
  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);

  const placeOrder = async () => {
    if (cart.length === 0) return;
    if (orderType === "DELIVERY" && (!customerPhone.trim() || !deliveryAddress.trim())) {
      toast.error("Please enter phone number and delivery address.");
      return;
    }
    setSubmitting(true);
    try {
      const idempKey = `cust-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const r = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: restaurant?.id,
          branchId: activeBranchId,
          tableToken: tableToken || undefined,
          orderType,
          paymentMethod,
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          deliveryAddress: orderType === "DELIVERY" ? deliveryAddress.trim() : undefined,
          deliveryInstructions: orderType === "DELIVERY" ? deliveryInstructions.trim() : undefined,
          notes: orderNotes.trim() || undefined,
          discountCode: promoCode.trim() || undefined,
          idempotencyKey: idempKey,
          items: cart.map((c) => ({
            menuItemId: c.item.id,
            quantity: c.quantity,
            variantId: c.variant?.id || null,
            addonIds: c.addons.map((a) => a.id),
            instructions: c.instructions || null,
          })),
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        toast.error(data.error || "Could not place order");
        return;
      }

      const ord = data.order;
      if (paymentMethod === "RAZORPAY_DEMO" || paymentMethod === "UPI_QR") {
        // Trigger clearly labeled Demo Mode online payment confirmation
        const pRes = await fetch("/api/public/payments/demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderNumber: ord.order_number,
            trackingToken: ord.tracking_token,
            method: paymentMethod,
            outcome: "SUCCESS",
          }),
        });
        if (pRes.ok) {
          toast.success(`DEMO Payment Recorded! Order ${ord.order_number} sent to kitchen (no real debit).`);
        } else {
          toast.warning(`Order created. Complete payment on the tracking page.`);
        }
      } else {
        toast.success(`Order ${ord.order_number} sent to kitchen! Pay at counter when ready.`);
      }

      setCart([]);
      setCartOpen(false);
      router.push(`/track/${ord.order_number}?token=${encodeURIComponent(ord.tracking_token)}`);
    } catch {
      toast.error("Failed to submit order");
    } finally {
      setSubmitting(false);
    }
  };

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F6F1] px-6 text-center">
        <BrandLogo />
        <h1 className="mt-6 font-serif text-2xl font-bold text-[#171717]">Menu Unavailable</h1>
        <p className="mt-2 text-sm text-[#6B665D]">{error}</p>
        <Link href="/menu" className="mt-6 rounded-xl bg-[#E87932] px-5 py-2.5 text-sm font-semibold text-white">
          Browse Default Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F8F6F1] pb-28">
      {/* Animated QR Scan Welcome Screen (short, lightweight, reduced-motion safe, skip on tap) */}
      {showWelcome && tableToken && (
        <div
          onClick={() => setShowWelcome(false)}
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-[#171717] px-6 text-center text-white"
        >
          <div className="animate-welcome max-w-sm space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#C49A55]/60 bg-[#E87932] font-serif text-3xl font-bold text-white shadow-xl">
              C
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#C49A55]">
              Welcome to
            </div>
            <h1 className="font-serif text-4xl font-bold tracking-[0.06em] text-white">
              CHATKARA
            </h1>
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#E87932]/60 bg-[#E87932]/20 px-5 py-2 text-base font-bold text-[#FDBA74]">
              Your Table: {tableInfo?.table_number || "..."}
            </div>
            <p className="text-xs text-neutral-400">
              {tableInfo?.branch_name || "Modern Indian Hospitality"} • Opening Hours {settings.opening_hours}
            </p>
            <button
              type="button"
              onClick={() => setShowWelcome(false)}
              className="mt-4 inline-flex h-11 items-center rounded-xl bg-[#E87932] px-7 text-sm font-semibold text-white shadow-lg hover:bg-[#D46722] cursor-pointer"
            >
              Discover Our Menu →
            </button>
          </div>
        </div>
      )}

      {/* Sticky Hospitality Header */}
      <header className="sticky top-0 z-30 border-b border-[#EAEAEA] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/"><BrandLogo compact /></Link>
            <div className="min-w-0">
              <div className="truncate font-serif text-base font-bold text-[#171717]">
                {restaurant?.name || "Chatkara Restaurant"}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#6B665D]">
                {tableInfo ? (
                  <Badge tone="orange" className="py-0 text-[10px]">
                    {tableInfo.label} • {tableInfo.section}
                  </Badge>
                ) : (
                  <>
                    <MapPin className="h-3 w-3 text-[#C49A55]" />
                    <span className="truncate">
                      {branches.find((b) => b.id === activeBranchId)?.name || "Select Branch"}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!tableInfo && branches.length > 1 && (
              <select
                value={activeBranchId}
                onChange={(e) => {
                  setActiveBranchId(e.target.value);
                  loadData(e.target.value);
                }}
                className="hidden h-8 rounded-lg border border-[#EAEAEA] bg-[#F8F6F1] px-2 text-xs font-medium sm:block"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}
            <button
              onClick={() => setCartOpen(true)}
              className="relative inline-flex h-9 items-center gap-2 rounded-xl bg-[#171717] px-3.5 text-xs font-semibold text-white hover:bg-[#2a2a2a] cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-[#E87932]" />
              <span>{cartCount}</span>
              {cartCount > 0 && <span className="hidden sm:inline">• {formatINR(grandTotal)}</span>}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 pt-5">
        {/* Welcome Banner */}
        <div className="mb-5 flex flex-col justify-between gap-3 rounded-2xl bg-[#171717] p-5 text-white sm:flex-row sm:items-center">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C49A55]">
              {tableInfo ? `Direct Table Service • ${tableInfo.branch_name}` : "Digital Ordering"}
            </div>
            <h1 className="mt-1 font-serif text-2xl font-bold">
              {tableInfo ? `Welcome to ${tableInfo.label}` : "Crafted Fresh, Ordered Effortlessly"}
            </h1>
            <p className="mt-1 text-xs text-neutral-300">
              No login required • Use promo <code className="rounded bg-white/15 px-1.5 py-0.5 text-[#E87932]">CHATKARA10</code> for 10% off
            </p>
          </div>
          <div className="flex gap-1.5 rounded-xl bg-white/10 p-1">
            {(["DINE_IN", "TAKEAWAY", "DELIVERY"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setOrderType(t)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  orderType === t ? "bg-[#E87932] text-white" : "text-neutral-300 hover:text-white"
                )}
              >
                {t === "DINE_IN" ? "Dine-In" : t === "TAKEAWAY" ? "Takeaway" : "Delivery"}
              </button>
            ))}
          </div>
        </div>

        {/* Search & Veg Filter */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A958C]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes, ingredients (e.g. paneer, biryani, garlic)..."
              className="pl-9 bg-white"
            />
          </div>
          <button
            onClick={() => setVegOnly((v) => !v)}
            className={cn(
              "inline-flex h-9.5 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer",
              vegOnly
                ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                : "border-[#EAEAEA] bg-white text-[#525252] hover:bg-[#FAF9F5]"
            )}
          >
            <VegIndicator isVeg={true} />
            Pure Veg Only
          </button>
        </div>

        {/* Category Pills */}
        <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedCat("ALL")}
            className={cn(
              "shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              selectedCat === "ALL" ? "bg-[#171717] text-white" : "border border-[#EAEAEA] bg-white text-[#525252] hover:bg-[#EFEBE1]"
            )}
          >
            All Categories ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCat(cat.id)}
              className={cn(
                "shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                selectedCat === cat.id ? "bg-[#E87932] text-white" : "border border-[#EAEAEA] bg-white text-[#525252] hover:bg-[#EFEBE1]"
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Dish Grid */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-36 w-full rounded-xl" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DEDAD0] bg-white p-12 text-center text-sm text-[#6B665D]">
            No dishes match your filter. Try clearing search or toggling Veg Only.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "flex w-full min-w-0 gap-3 rounded-xl border border-[#EAEAEA] bg-white p-3 transition-all hover:shadow-md sm:gap-3.5 sm:p-3.5",
                  item.is_sold_out === 1 && "opacity-60"
                )}
              >
                <button
                  type="button"
                  onClick={() => openCustomize(item)}
                  className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#EAEAEA] cursor-pointer sm:h-28 sm:w-28"
                >
                  <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
                  {item.is_sold_out === 1 && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-[10px] font-bold uppercase text-white">
                      Sold Out
                    </span>
                  )}
                </button>
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <VegIndicator isVeg={item.is_veg} />
                        <h3 className="truncate text-sm font-semibold text-[#171717]">{item.name}</h3>
                      </div>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#6B665D]">
                      {item.description}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[#8A857C]">
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-3 w-3" /> {item.prep_time_min}m
                      </span>
                      {(item.spice_level === "SPICY" || item.spice_level === "EXTRA_SPICY") && (
                        <span className="inline-flex items-center gap-0.5 text-[#C85A17]">
                          <Flame className="h-3 w-3" /> Spicy
                        </span>
                      )}
                      {item.is_featured === 1 && <Badge tone="gold" className="px-1.5 py-0 text-[9px]">Signature</Badge>}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-sm font-bold text-[#171717]">{formatINR(item.price)}</span>
                    <Button
                      size="sm"
                      variant={item.is_sold_out ? "outline" : "primary"}
                      disabled={item.is_sold_out === 1}
                      onClick={() => quickAdd(item)}
                      className="h-7.5 px-2.5 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
                    >
                      <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      {item.variants.length > 0 || item.addons.length > 0 ? "Customize" : "Add"}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Floating Bottom Cart Bar (Mobile-First) */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-4 left-4 right-4 z-30 mx-auto max-w-xl">
          <button
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-[#171717] px-5 py-3.5 text-white shadow-2xl hover:bg-[#242424] cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E87932] text-xs font-bold">
                {cartCount}
              </span>
              <div className="text-left">
                <div className="text-sm font-bold">{formatINR(grandTotal)}</div>
                <div className="text-[10px] text-neutral-400">Incl. taxes &amp; charges</div>
              </div>
            </div>
            <span className="text-xs font-semibold text-[#C49A55]">View Cart &amp; Order →</span>
          </button>
        </div>
      )}

      {/* Dish Customization Modal */}
      <Modal
        open={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.name || ""}
        description={activeItem?.ingredients_info ? `Ingredients: ${activeItem.ingredients_info}` : undefined}
      >
        {activeItem && (
          <div className="space-y-4">
            <img
              src={activeItem.image_url}
              alt={activeItem.name}
              className="aspect-[16/9] max-h-48 w-full rounded-xl object-cover"
            />
            <p className="text-xs leading-relaxed text-[#525252]">{activeItem.description}</p>
            {activeItem.allergens && activeItem.allergens !== "None" && (
              <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                Allergens: {activeItem.allergens}
              </div>
            )}

            {activeItem.variants.length > 0 && (
              <div>
                <Label>Select Portion / Variant</Label>
                <div className="space-y-1.5">
                  {activeItem.variants.map((v) => (
                    <label
                      key={v.id}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs",
                        chosenVariant?.id === v.id ? "border-[#E87932] bg-[#FDF7F2]" : "border-[#EAEAEA]"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          checked={chosenVariant?.id === v.id}
                          onChange={() => setChosenVariant(v)}
                          className="accent-[#E87932]"
                        />
                        {v.name}
                      </span>
                      <span className="font-semibold">
                        {formatINR(activeItem.price + v.price_delta)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {activeItem.addons.length > 0 && (
              <div>
                <Label>Add-ons (Optional)</Label>
                <div className="space-y-1.5">
                  {activeItem.addons.map((a) => {
                    const checked = chosenAddons.includes(a.id);
                    return (
                      <label
                        key={a.id}
                        className={cn(
                          "flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs",
                          checked ? "border-[#E87932] bg-[#FDF7F2]" : "border-[#EAEAEA]"
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setChosenAddons((prev) =>
                                checked ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                              )
                            }
                            className="accent-[#E87932]"
                          />
                          {a.name}
                        </span>
                        <span className="font-semibold">+{formatINR(a.price)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <Label>Cooking Instructions</Label>
              <Input
                value={itemNote}
                onChange={(e) => setItemNote(e.target.value)}
                placeholder="e.g. Less spicy, Jain style, no coriander..."
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#EAEAEA]">
              <div className="flex items-center gap-2 rounded-lg border border-[#EAEAEA] p-1">
                <button onClick={() => setItemQty((q) => Math.max(1, q - 1))} className="p-1 cursor-pointer">
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center text-sm font-semibold">{itemQty}</span>
                <button onClick={() => setItemQty((q) => q + 1)} className="p-1 cursor-pointer">
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <Button onClick={addToCart}>
                Add to Cart •{" "}
                {formatINR(
                  (activeItem.price +
                    (chosenVariant?.price_delta ?? 0) +
                    activeItem.addons
                      .filter((a) => chosenAddons.includes(a.id))
                      .reduce((s, a) => s + a.price, 0)) *
                    itemQty
                )}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] px-5 py-4">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#171717]">Your Order</h2>
                <p className="text-xs text-[#6B665D]">
                  {orderType === "DINE_IN" && tableInfo ? tableInfo.label : orderType.replace("_", " ")} • Server-verified pricing
                </p>
              </div>
              <button onClick={() => setCartOpen(false)} className="rounded-lg p-1.5 hover:bg-[#F3F1EB] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {cart.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#6B665D]">Your cart is empty.</div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((c) => (
                      <div key={c.key} className="flex items-start justify-between gap-3 rounded-xl border border-[#EAEAEA] p-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <VegIndicator isVeg={c.item.is_veg} />
                            <span className="truncate text-xs font-semibold text-[#171717]">{c.item.name}</span>
                          </div>
                          {c.variant && <div className="text-[11px] text-[#6B665D]">{c.variant.name}</div>}
                          {c.addons.length > 0 && (
                            <div className="text-[10px] text-[#8A857C]">+ {c.addons.map((a) => a.name).join(", ")}</div>
                          )}
                          {c.instructions && (
                            <div className="mt-0.5 text-[10px] italic text-[#C85A17]">Note: {c.instructions}</div>
                          )}
                          <div className="mt-1.5 text-xs font-bold text-[#171717]">
                            {formatINR(c.unitTotal * c.quantity)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 rounded-lg border border-[#EAEAEA] p-0.5">
                          <button onClick={() => updateQty(c.key, -1)} className="p-1 hover:bg-[#F3F1EB] rounded cursor-pointer">
                            {c.quantity === 1 ? <Trash2 className="h-3 w-3 text-red-500" /> : <Minus className="h-3 w-3" />}
                          </button>
                          <span className="w-5 text-center text-xs font-semibold">{c.quantity}</span>
                          <button onClick={() => updateQty(c.key, 1)} className="p-1 hover:bg-[#F3F1EB] rounded cursor-pointer">
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Guest Details */}
                  <div className="space-y-3 border-t border-[#EAEAEA] pt-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Your Name (optional)</Label>
                        <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Guest name" />
                      </div>
                      <div>
                        <Label>Phone {orderType === "DELIVERY" ? "*" : "(for loyalty)"}</Label>
                        <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="+91 98..." />
                      </div>
                    </div>
                    {orderType === "DELIVERY" && (
                      <>
                        <div>
                          <Label>Delivery Address *</Label>
                          <Textarea rows={2} value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} placeholder="Flat, Building, Landmark..." />
                        </div>
                        <div>
                          <Label>Delivery Instructions</Label>
                          <Input value={deliveryInstructions} onChange={(e) => setDeliveryInstructions(e.target.value)} placeholder="Gate code, call on arrival..." />
                        </div>
                      </>
                    )}
                    <div>
                      <Label>Kitchen / Order Note</Label>
                      <Input value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} placeholder="Any allergy or serving requests" />
                    </div>
                    <div>
                      <Label>Promo Code</Label>
                      <Input value={promoCode} onChange={(e) => setPromoCode(e.target.value)} placeholder="Try CHATKARA10 or WELCOME100" />
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div className="space-y-2 border-t border-[#EAEAEA] pt-4">
                    <Label>Payment Method</Label>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("PAY_AT_COUNTER")}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border p-3 text-left text-xs cursor-pointer",
                        paymentMethod === "PAY_AT_COUNTER" ? "border-[#E87932] bg-[#FDF7F2]" : "border-[#EAEAEA]"
                      )}
                    >
                      <Wallet className="h-4 w-4 text-[#171717]" />
                      <div className="flex-1">
                        <div className="font-semibold text-[#171717]">Pay at Counter / Cash</div>
                        <div className="text-[10px] text-[#6B665D]">Order enters kitchen now; pay cashier anytime</div>
                      </div>
                      {paymentMethod === "PAY_AT_COUNTER" && <CheckCircle2 className="h-4 w-4 text-[#E87932]" />}
                    </button>

                    {settings.demo_payments_enabled !== 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setPaymentMethod("UPI_QR")}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl border p-3 text-left text-xs cursor-pointer",
                            paymentMethod === "UPI_QR" ? "border-[#E87932] bg-[#FDF7F2]" : "border-[#EAEAEA]"
                          )}
                        >
                          <CreditCard className="h-4 w-4 text-[#C49A55]" />
                          <div className="flex-1">
                            <div className="flex items-center gap-1.5 font-semibold text-[#171717]">
                              <span>Pay via UPI QR</span>
                              <Badge tone="gold" className="px-1.5 py-0 text-[9px]">DEMO PAYMENT</Badge>
                            </div>
                            <div className="text-[10px] text-[#6B665D]">Separate Payment QR • {settings.upi_id}</div>
                          </div>
                          {paymentMethod === "UPI_QR" && <CheckCircle2 className="h-4 w-4 text-[#E87932]" />}
                        </button>

                        {paymentMethod === "UPI_QR" && (
                          <div className="rounded-xl border border-[#E8D5B0] bg-[#FDFBF6] p-3 text-center text-[11px] space-y-2">
                            {settings.upi_qr_image_url ? (
                              <img src={settings.upi_qr_image_url} alt="UPI Payment QR" className="mx-auto h-32 w-32 rounded-lg border border-[#EAEAEA] bg-white object-contain p-1" />
                            ) : (
                              <div className="mx-auto flex h-20 w-44 items-center justify-center rounded-lg border border-dashed border-[#C49A55] bg-white font-mono text-[11px] text-[#8A6D3B]">
                                {settings.upi_id}
                              </div>
                            )}
                            <p className="text-[#7D6843]">{settings.payment_qr_note}</p>
                            <div className="font-semibold text-amber-800">Simulated confirmation only — no real money debited.</div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => setPaymentMethod("RAZORPAY_DEMO")}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl border p-3 text-left text-xs cursor-pointer",
                            paymentMethod === "RAZORPAY_DEMO" ? "border-[#E87932] bg-[#FDF7F2]" : "border-[#EAEAEA]"
                          )}
                        >
                          <CreditCard className="h-4 w-4 text-[#E87932]" />
                          <div className="flex-1">
                            <div className="flex items-center gap-1.5 font-semibold text-[#171717]">
                              <span>Online Card / Razorpay</span>
                              <Badge tone="gold" className="px-1.5 py-0 text-[9px]">DEMO MODE</Badge>
                            </div>
                            <div className="text-[10px] text-[#6B665D]">Simulated gateway checkout (no real charge)</div>
                          </div>
                          {paymentMethod === "RAZORPAY_DEMO" && <CheckCircle2 className="h-4 w-4 text-[#E87932]" />}
                        </button>
                      </>
                    )}
                  </div>

                  {/* Bill Breakdown */}
                  <div className="space-y-1.5 rounded-xl bg-[#FAF9F5] p-3.5 text-xs">
                    <div className="flex justify-between text-[#525252]"><span>Subtotal</span><span>{formatINR(subtotal)}</span></div>
                    {discount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatINR(discount)}</span></div>}
                    <div className="flex justify-between text-[#525252]"><span>GST ({settings.tax_rate_percent}%)</span><span>{formatINR(tax)}</span></div>
                    {serviceCharge > 0 && <div className="flex justify-between text-[#525252]"><span>Service Charge</span><span>{formatINR(serviceCharge)}</span></div>}
                    {packagingFee > 0 && <div className="flex justify-between text-[#525252]"><span>Packaging</span><span>{formatINR(packagingFee)}</span></div>}
                    {deliveryFee > 0 && <div className="flex justify-between text-[#525252]"><span>Delivery Fee</span><span>{formatINR(deliveryFee)}</span></div>}
                    <div className="flex justify-between border-t border-[#EAEAEA] pt-2 text-sm font-bold text-[#171717]">
                      <span>Estimated Total</span>
                      <span>{formatINR(grandTotal)}</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-[#EAEAEA] p-4">
                <Button className="w-full" size="lg" loading={submitting} onClick={placeOrder}>
                  {paymentMethod === "PAY_AT_COUNTER"
                    ? `Confirm Order (Pay at Counter) • ${formatINR(grandTotal)}`
                    : `Confirm Order & Demo Pay • ${formatINR(grandTotal)}`}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
