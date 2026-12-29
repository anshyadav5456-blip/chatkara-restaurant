"use client";

import React from "react";
import { formatDateTime, formatINR, labelize } from "@/lib/utils";

export interface PrintableOrderData {
  order_number: string;
  order_type: string;
  table_number?: string | null;
  customer_name?: string | null;
  created_at: string;
  subtotal: number;
  discount_amount: number;
  tax_rate_percent?: number;
  tax_amount: number;
  service_charge?: number;
  packaging_fee?: number;
  delivery_fee?: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  receipt_number?: string | null;
  notes?: string | null;
  restaurant_name?: string;
  branch_name?: string;
  branch_address?: string;
  gstin?: string;
  items: {
    item_name: string;
    variant_name?: string | null;
    quantity: number;
    unit_price: number;
    line_total: number;
    instructions?: string | null;
  }[];
}

export function KitchenTicketView({ order, isReprint = false }: { order: PrintableOrderData; isReprint?: boolean }) {
  return (
    <div className="thermal-ticket mx-auto w-[300px] rounded-lg border border-dashed border-[#171717]/40 bg-white p-4 font-mono text-xs text-black">
      <div className="text-center border-b border-dashed border-black pb-2">
        <div className="text-sm font-bold tracking-wider">*** KITCHEN ORDER TICKET ***</div>
        {isReprint && <div className="font-bold">[REPRINT]</div>}
        <div className="mt-1 font-bold">{order.restaurant_name || "CHATKARA RESTAURANT"}</div>
        <div>{order.branch_name || "Bandra Flagship"}</div>
      </div>
      <div className="py-2 border-b border-dashed border-black space-y-0.5">
        <div className="flex justify-between"><span>ORDER:</span><span className="font-bold">{order.order_number}</span></div>
        <div className="flex justify-between"><span>TYPE:</span><span className="font-bold">{labelize(order.order_type)}</span></div>
        {order.table_number && (
          <div className="flex justify-between"><span>TABLE:</span><span className="text-sm font-bold">#{order.table_number}</span></div>
        )}
        <div className="flex justify-between"><span>TIME:</span><span>{formatDateTime(order.created_at)}</span></div>
      </div>
      <div className="py-2 border-b border-dashed border-black space-y-2">
        {order.items.map((it, idx) => (
          <div key={idx}>
            <div className="flex justify-between font-bold">
              <span>{it.quantity}× {it.item_name}</span>
            </div>
            {it.variant_name && <div className="pl-4 text-[11px]">• Variant: {it.variant_name}</div>}
            {it.instructions && <div className="pl-4 text-[11px] font-bold">» NOTE: {it.instructions}</div>}
          </div>
        ))}
      </div>
      {order.notes && (
        <div className="py-2 border-b border-dashed border-black">
          <div className="font-bold">ORDER NOTE:</div>
          <div>{order.notes}</div>
        </div>
      )}
      <div className="pt-2 text-center text-[10px]">80mm Thermal KOT Compatible</div>
    </div>
  );
}

export function CustomerReceiptView({ order }: { order: PrintableOrderData }) {
  return (
    <div className="thermal-ticket mx-auto w-[310px] rounded-lg border border-[#EAEAEA] bg-white p-5 font-mono text-xs text-black shadow-sm">
      <div className="text-center border-b border-dashed border-black pb-2.5">
        <div className="font-serif text-base font-bold tracking-widest">CHATKARA</div>
        <div className="text-[10px]">{order.branch_name || "Bandra Flagship"}</div>
        {order.branch_address && <div className="text-[10px]">{order.branch_address}</div>}
        <div className="text-[10px]">GSTIN: {order.gstin || "27AABCC1234F1Z5"}</div>
      </div>
      <div className="py-2 border-b border-dashed border-black space-y-0.5 text-[11px]">
        <div className="flex justify-between"><span>Receipt:</span><span className="font-bold">{order.receipt_number || order.order_number}</span></div>
        <div className="flex justify-between"><span>Order:</span><span>{order.order_number}</span></div>
        <div className="flex justify-between"><span>Channel:</span><span>{labelize(order.order_type)}{order.table_number ? ` • T${order.table_number}` : ""}</span></div>
        <div className="flex justify-between"><span>Guest:</span><span>{order.customer_name || "Walk-in"}</span></div>
        <div className="flex justify-between"><span>Date:</span><span>{formatDateTime(order.created_at)}</span></div>
      </div>
      <div className="py-2 border-b border-dashed border-black space-y-1.5 text-[11px]">
        {order.items.map((it, idx) => (
          <div key={idx} className="flex justify-between gap-2">
            <div className="min-w-0">
              <div>{it.quantity}× {it.item_name}</div>
              {it.variant_name && <div className="text-[10px] text-neutral-600">{it.variant_name}</div>}
            </div>
            <span className="shrink-0">{formatINR(it.line_total)}</span>
          </div>
        ))}
      </div>
      <div className="py-2 border-b border-dashed border-black space-y-0.5 text-[11px]">
        <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(order.subtotal)}</span></div>
        {order.discount_amount > 0 && (
          <div className="flex justify-between"><span>Discount</span><span>-{formatINR(order.discount_amount)}</span></div>
        )}
        <div className="flex justify-between"><span>GST ({order.tax_rate_percent ?? 5}%)</span><span>{formatINR(order.tax_amount)}</span></div>
        {(order.service_charge ?? 0) > 0 && (
          <div className="flex justify-between"><span>Service Charge</span><span>{formatINR(order.service_charge!)}</span></div>
        )}
        {(order.packaging_fee ?? 0) > 0 && (
          <div className="flex justify-between"><span>Packaging</span><span>{formatINR(order.packaging_fee!)}</span></div>
        )}
        {(order.delivery_fee ?? 0) > 0 && (
          <div className="flex justify-between"><span>Delivery Fee</span><span>{formatINR(order.delivery_fee!)}</span></div>
        )}
        <div className="flex justify-between pt-1.5 text-sm font-bold border-t border-dashed border-black">
          <span>TOTAL</span>
          <span>{formatINR(order.total_amount)}</span>
        </div>
      </div>
      <div className="py-2 text-[11px] space-y-0.5">
        <div className="flex justify-between"><span>Method:</span><span>{labelize(order.payment_method)}</span></div>
        <div className="flex justify-between"><span>Status:</span><span className="font-bold">{order.payment_status}</span></div>
      </div>
      <div className="pt-2 border-t border-dashed border-black text-center text-[10px]">
        Thank you for dining with Chatkara!
      </div>
    </div>
  );
}
