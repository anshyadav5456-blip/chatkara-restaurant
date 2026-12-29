"use client";

import React, { useEffect, useState } from "react";
import { Plus, Upload, Archive, Pencil, FolderEdit } from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Textarea,
  VegIndicator,
  Badge,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

interface VariantDraft {
  name: string;
  priceDelta: number;
  isDefault?: boolean;
}
interface AddonDraft {
  name: string;
  price: number;
}
interface MenuItem {
  id: string;
  category_id: string;
  category_name: string;
  name: string;
  description: string;
  image_url: string;
  base_price: number;
  cost_price: number;
  is_veg: number;
  is_available: number;
  is_sold_out: number;
  is_archived?: number;
  spice_level: string;
  prep_time_min: number;
  allergens?: string;
  ingredients_info?: string;
  variants?: { id: string; name: string; price_delta: number; is_default: number }[];
  addons?: { id: string; name: string; price: number }[];
}

export default function MenuManagementPage() {
  const [categories, setCategories] = useState<{ id: string; name: string; description?: string; is_active?: number }[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [filterCat, setFilterCat] = useState("ALL");
  const [showArchived, setShowArchived] = useState(false);

  const [itemModal, setItemModal] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [catModal, setCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<{ id: string; name: string; description: string } | null>(null);
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [uploading, setUploading] = useState(false);

  const emptyForm = {
    categoryId: "",
    name: "",
    description: "",
    imageUrl: "/images/menu/butter-chicken.jpg",
    basePrice: 350,
    costPrice: 110,
    isVeg: true,
    spiceLevel: "MEDIUM",
    prepTimeMin: 15,
    allergens: "",
    ingredientsInfo: "",
    variants: [] as VariantDraft[],
    addons: [] as AddonDraft[],
  };
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    const r = await fetch("/api/menu/items");
    if (r.ok) {
      const d = await r.json();
      setCategories(d.categories || []);
      setItems(d.items || []);
      if (!form.categoryId && d.categories?.[0]) {
        setForm((f) => ({ ...f, categoryId: d.categories[0].id }));
      }
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uploadImage = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) return toast.error(d.error || "Upload failed");
      setForm((f) => ({ ...f, imageUrl: d.url }));
      toast.success("Dish image uploaded!");
    } finally {
      setUploading(false);
    }
  };

  const openAdd = () => {
    setEditingItemId(null);
    setForm({ ...emptyForm, categoryId: categories[0]?.id || "" });
    setItemModal(true);
  };

  const openEdit = (it: MenuItem) => {
    setEditingItemId(it.id);
    setForm({
      categoryId: it.category_id,
      name: it.name,
      description: it.description,
      imageUrl: it.image_url,
      basePrice: it.base_price,
      costPrice: it.cost_price,
      isVeg: Boolean(it.is_veg),
      spiceLevel: it.spice_level || "MEDIUM",
      prepTimeMin: it.prep_time_min || 15,
      allergens: it.allergens || "",
      ingredientsInfo: it.ingredients_info || "",
      variants: (it.variants || []).map((v) => ({ name: v.name, priceDelta: v.price_delta, isDefault: Boolean(v.is_default) })),
      addons: (it.addons || []).map((a) => ({ name: a.name, price: a.price })),
    });
    setItemModal(true);
  };

  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingItemId ? `/api/menu/items/${editingItemId}` : "/api/menu/items";
    const method = editingItemId ? "PATCH" : "POST";
    const r = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Failed to save dish");
    toast.success(editingItemId ? "Dish updated — live on customer QR menu!" : "Dish added — live immediately on QR menu!");
    setItemModal(false);
    load();
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/menu/categories", {
      method: editingCat ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingCat ? { id: editingCat.id, name: catName, description: catDesc } : { name: catName, description: catDesc }),
    });
    if (r.ok) {
      toast.success(editingCat ? "Category updated" : "Category created");
      setCatName("");
      setCatDesc("");
      setEditingCat(null);
      setCatModal(false);
      load();
    }
  };

  const toggleFlag = async (item: MenuItem, field: "isSoldOut" | "isAvailable" | "isArchived") => {
    const currentVal = field === "isSoldOut" ? item.is_sold_out : field === "isAvailable" ? item.is_available : item.is_archived || 0;
    const r = await fetch(`/api/menu/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: !currentVal }),
    });
    if (r.ok) {
      toast.success("Menu updated on customer QR screens");
      load();
    }
  };

  const shown = items.filter((i) => {
    if (!showArchived && i.is_archived === 1) return false;
    if (filterCat !== "ALL" && i.category_id !== filterCat) return false;
    return true;
  });

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Menu & Category Editor"
        subtitle="Edit prices, photos, variants, add-ons & availability — updates reflect immediately on customer QR menus."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? "Hide Archived" : "Show Archived"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => { setEditingCat(null); setCatName(""); setCatDesc(""); setCatModal(true); }}>
              + Category
            </Button>
            <Button size="sm" onClick={openAdd}>
              <Plus className="h-3.5 w-3.5" /> Add Menu Item
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setFilterCat("ALL")} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${filterCat === "ALL" ? "bg-[#171717] text-white" : "border border-[#EAEAEA] bg-white text-[#525252]"}`}>
          All ({items.filter((i) => showArchived || !i.is_archived).length})
        </button>
        {categories.map((c) => (
          <div key={c.id} className="inline-flex items-center">
            <button onClick={() => setFilterCat(c.id)} className={`rounded-l-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${filterCat === c.id ? "bg-[#E87932] text-white" : "border border-r-0 border-[#EAEAEA] bg-white text-[#525252]"}`}>
              {c.name}
            </button>
            <button
              title={`Edit ${c.name}`}
              onClick={() => { setEditingCat({ id: c.id, name: c.name, description: c.description || "" }); setCatName(c.name); setCatDesc(c.description || ""); setCatModal(true); }}
              className="rounded-r-full border border-[#EAEAEA] bg-[#FAF9F5] px-2 py-1.5 text-[#6B665D] hover:text-[#171717] cursor-pointer"
            >
              <FolderEdit className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((it) => {
          const margin = it.base_price > 0 ? Math.round(((it.base_price - it.cost_price) / it.base_price) * 100) : 0;
          return (
            <Card key={it.id} className={`overflow-hidden flex flex-col ${it.is_archived ? "opacity-60" : ""}`}>
              <div className="relative aspect-[16/10] bg-[#EAEAEA]">
                <img src={it.image_url} alt={it.name} className="h-full w-full object-cover" />
                <div className="absolute top-2 right-2 flex gap-1">
                  {it.is_archived === 1 && <Badge tone="dark">Archived</Badge>}
                  {it.is_sold_out === 1 && <Badge tone="error">Sold Out</Badge>}
                  {it.is_available === 0 && <Badge tone="dark">Hidden</Badge>}
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <VegIndicator isVeg={it.is_veg} />
                      <h3 className="truncate text-sm font-bold text-[#171717]">{it.name}</h3>
                    </div>
                    <span className="font-bold text-sm text-[#E87932]">{formatINR(it.base_price)}</span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#8A857C]">
                    {it.category_name} • Cost {formatINR(it.cost_price)} • Margin <strong className="text-emerald-700">{margin}%</strong>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-[#6B665D]">{it.description}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#F3F1EB] pt-3">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(it)}>
                    <Pencil className="h-3 w-3" /> Edit
                  </Button>
                  <Button size="sm" variant={it.is_sold_out ? "primary" : "outline"} onClick={() => toggleFlag(it, "isSoldOut")}>
                    {it.is_sold_out ? "Restore" : "Sold Out"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleFlag(it, "isAvailable")}>
                    {it.is_available ? "Hide" : "Show"}
                  </Button>
                  <Button size="sm" variant="ghost" title={it.is_archived ? "Unarchive" : "Archive"} onClick={() => toggleFlag(it, "isArchived")}>
                    <Archive className="h-3.5 w-3.5 text-[#8A6D3B]" />
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Add / Edit Item Modal */}
      <Modal open={itemModal} onClose={() => setItemModal(false)} title={editingItemId ? "Edit Menu Item" : "Add Menu Item"} maxWidth="max-w-xl">
        <form onSubmit={saveItem} className="space-y-3.5">
          <div>
            <Label>Dish Name *</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Truffle Malai Kofta" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Spice Level</Label>
              <Select value={form.spiceLevel} onChange={(e) => setForm({ ...form, spiceLevel: e.target.value })}>
                <option value="MILD">Mild</option>
                <option value="MEDIUM">Medium</option>
                <option value="SPICY">Spicy</option>
                <option value="EXTRA_SPICY">Extra Spicy</option>
              </Select>
            </div>
            <div>
              <Label>Selling Price (INR) *</Label>
              <Input type="number" required min={0} value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: Number(e.target.value) })} />
            </div>
            <div>
              <Label>Cost Price / COGS (INR)</Label>
              <Input type="number" min={0} value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <Label>Dish Image (Upload JPG/PNG/WEBP)</Label>
            <div className="flex items-center gap-2">
              <Input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="flex-1" />
              <label className="inline-flex h-9.5 cursor-pointer items-center gap-1 rounded-lg border border-[#EAEAEA] bg-[#FAF9F5] px-3 text-xs font-medium hover:bg-[#EFEBE1]">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "..." : "Upload"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && uploadImage(e.target.files[0])} />
              </label>
            </div>
          </div>

          {/* Variants Editor */}
          <div className="rounded-xl border border-[#EAEAEA] bg-[#FAF9F5] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Sizes / Variants</span>
              <button type="button" onClick={() => setForm({ ...form, variants: [...form.variants, { name: "", priceDelta: 0 }] })} className="text-[11px] font-semibold text-[#E87932] cursor-pointer">+ Add Variant</button>
            </div>
            {form.variants.map((v, idx) => (
              <div key={idx} className="flex gap-2">
                <Input value={v.name} placeholder="e.g. Full Portion" onChange={(e) => { const next = [...form.variants]; next[idx] = { ...v, name: e.target.value }; setForm({ ...form, variants: next }); }} />
                <Input type="number" className="w-28" value={v.priceDelta} placeholder="+₹" onChange={(e) => { const next = [...form.variants]; next[idx] = { ...v, priceDelta: Number(e.target.value) }; setForm({ ...form, variants: next }); }} />
                <button type="button" onClick={() => setForm({ ...form, variants: form.variants.filter((_, i) => i !== idx) })} className="px-2 text-xs text-red-500 cursor-pointer">×</button>
              </div>
            ))}
          </div>

          {/* Add-ons Editor */}
          <div className="rounded-xl border border-[#EAEAEA] bg-[#FAF9F5] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Add-ons</span>
              <button type="button" onClick={() => setForm({ ...form, addons: [...form.addons, { name: "", price: 40 }] })} className="text-[11px] font-semibold text-[#E87932] cursor-pointer">+ Add Add-on</button>
            </div>
            {form.addons.map((a, idx) => (
              <div key={idx} className="flex gap-2">
                <Input value={a.name} placeholder="e.g. Extra Butter" onChange={(e) => { const next = [...form.addons]; next[idx] = { ...a, name: e.target.value }; setForm({ ...form, addons: next }); }} />
                <Input type="number" className="w-28" value={a.price} placeholder="₹" onChange={(e) => { const next = [...form.addons]; next[idx] = { ...a, price: Number(e.target.value) }; setForm({ ...form, addons: next }); }} />
                <button type="button" onClick={() => setForm({ ...form, addons: form.addons.filter((_, i) => i !== idx) })} className="px-2 text-xs text-red-500 cursor-pointer">×</button>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.isVeg} onChange={(e) => setForm({ ...form, isVeg: e.target.checked })} className="accent-emerald-600" />
            Vegetarian Dish
          </label>
          <Button type="submit" className="w-full">{editingItemId ? "Save Dish Changes" : "Create Menu Item"}</Button>
        </form>
      </Modal>

      {/* Category Add/Edit Modal */}
      <Modal open={catModal} onClose={() => setCatModal(false)} title={editingCat ? "Edit Category" : "Create Category"}>
        <form onSubmit={saveCategory} className="space-y-4">
          <div>
            <Label>Category Name *</Label>
            <Input required value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Tandoor Specials" />
          </div>
          <div>
            <Label>Description</Label>
            <Input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
          </div>
          <Button type="submit" className="w-full">{editingCat ? "Update Category" : "Create Category"}</Button>
        </form>
      </Modal>
    </div>
  );
}
