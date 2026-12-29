import { z } from "zod";
import {
  COMPLAINT_STATUSES,
  EXPENSE_CATEGORIES,
  ORDER_STATUSES,
  ORDER_TYPES,
  PAYMENT_METHODS,
  RESERVATION_STATUSES,
  ROLES,
  TABLE_STATUSES,
} from "@/lib/constants";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
  expectedRole: z.enum(ROLES).optional(),
});

export const registerTenantSchema = z.object({
  restaurantName: z.string().min(2).max(80),
  ownerName: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(7).max(20),
  password: z.string().min(6).max(100),
  branchName: z.string().min(2).max(80).default("Main Branch"),
  city: z.string().min(2).max(60),
  address: z.string().min(4).max(200),
  planCode: z.enum(["BASIC", "STANDARD", "PREMIUM", "STARTER", "GROWTH", "ENTERPRISE"]).default("STANDARD"),
});

export const orderItemInputSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50),
  variantId: z.string().optional().nullable(),
  addonIds: z.array(z.string()).optional().default([]),
  instructions: z.string().max(300).optional().nullable(),
});

export const createOrderSchema = z.object({
  restaurantId: z.string().optional(),
  branchId: z.string().optional(),
  tableToken: z.string().optional().nullable(),
  tableId: z.string().optional().nullable(),
  orderType: z.enum(ORDER_TYPES),
  paymentMethod: z.enum(PAYMENT_METHODS).default("PAY_AT_COUNTER"),
  customerName: z.string().max(100).optional().nullable(),
  customerPhone: z.string().max(25).optional().nullable(),
  customerEmail: z.string().email().optional().or(z.literal("")).nullable(),
  deliveryAddress: z.string().max(300).optional().nullable(),
  deliveryInstructions: z.string().max(300).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
  discountCode: z.string().max(30).optional().nullable(),
  discountAmount: z.number().min(0).max(50000).optional(),
  redeemPoints: z.number().int().min(0).optional(),
  idempotencyKey: z.string().max(120).optional().nullable(),
  source: z.enum(["QR_MENU", "WEB_MENU", "POS", "PHONE"]).optional(),
  items: z.array(orderItemInputSchema).min(1).max(50),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  priority: z.enum(["NORMAL", "HIGH", "URGENT"]).optional(),
  waiterName: z.string().max(80).optional().nullable(),
  cancelReason: z.string().max(300).optional(),
  rejectReason: z.string().max(300).optional(),
});

export const settlePaymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
  cashTendered: z.number().min(0).optional(),
  gatewayPaymentId: z.string().max(120).optional(),
  idempotencyKey: z.string().max(120).optional(),
});

export const refundPaymentSchema = z.object({
  amount: z.number().positive(),
  reason: z.string().min(3).max(300),
});

export const tableSchema = z.object({
  branchId: z.string().optional(),
  tableNumber: z.string().min(1).max(16),
  label: z.string().min(1).max(40),
  section: z.string().min(1).max(40).default("Main Dining"),
  capacity: z.number().int().min(1).max(30).default(4),
  status: z.enum(TABLE_STATUSES).optional(),
});

export const reservationCreateSchema = z.object({
  restaurantId: z.string().optional(),
  branchId: z.string().optional(),
  customerName: z.string().min(2).max(100),
  customerPhone: z.string().min(7).max(25),
  customerEmail: z.string().email().optional().or(z.literal("")).nullable(),
  partySize: z.number().int().min(1).max(20),
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/),
  specialRequests: z.string().max(400).optional().nullable(),
});

export const reservationUpdateSchema = z.object({
  status: z.enum(RESERVATION_STATUSES).optional(),
  tableId: z.string().nullable().optional(),
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  partySize: z.number().int().min(1).max(20).optional(),
});

export const menuItemSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(2).max(100),
  description: z.string().max(600).default(""),
  imageUrl: z.string().max(500).optional().nullable(),
  basePrice: z.number().min(0).max(50000),
  costPrice: z.number().min(0).max(50000).default(0),
  isVeg: z.boolean().default(true),
  spiceLevel: z.enum(["MILD", "MEDIUM", "SPICY", "EXTRA_SPICY"]).default("MEDIUM"),
  prepTimeMin: z.number().int().min(1).max(180).default(15),
  allergens: z.string().max(200).default(""),
  ingredientsInfo: z.string().max(400).default(""),
  isFeatured: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  isSoldOut: z.boolean().default(false),
  variants: z.array(z.object({
    name: z.string().min(1),
    priceDelta: z.number(),
    isDefault: z.boolean().optional(),
  })).optional(),
  addons: z.array(z.object({
    name: z.string().min(1),
    price: z.number().min(0),
  })).optional(),
});

export const inventoryAdjustSchema = z.object({
  ingredientId: z.string().min(1),
  txnType: z.enum(["PURCHASE", "ADJUSTMENT", "WASTAGE", "RETURN"]),
  quantityChange: z.number().refine((v) => v !== 0, "Quantity must be non-zero"),
  unitCost: z.number().min(0).optional(),
  notes: z.string().max(300).optional(),
  idempotencyKey: z.string().max(120).optional(),
});

export const expenseSchema = z.object({
  branchId: z.string().optional(),
  category: z.enum(EXPENSE_CATEGORIES),
  title: z.string().min(2).max(120),
  amount: z.number().positive().max(10000000),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethod: z.string().max(40).default("BANK_TRANSFER"),
  vendor: z.string().max(120).optional().nullable(),
  notes: z.string().max(400).optional().nullable(),
});

export const reviewCreateSchema = z.object({
  orderNumber: z.string().min(3),
  trackingToken: z.string().min(4),
  overallRating: z.number().int().min(1).max(5),
  foodRating: z.number().int().min(1).max(5).optional(),
  serviceRating: z.number().int().min(1).max(5).optional(),
  deliveryRating: z.number().int().min(1).max(5).optional(),
  comment: z.string().max(1000).optional(),
  suggestion: z.string().max(500).optional(),
});

export const reviewUpdateSchema = z.object({
  complaintStatus: z.enum(COMPLAINT_STATUSES),
  resolutionNotes: z.string().max(500).optional(),
});

export const staffCreateSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().max(25).optional().nullable(),
  password: z.string().min(6).max(100),
  role: z.enum(ROLES.filter((r) => r !== "SUPER_ADMIN") as [string, ...string[]]),
  branchId: z.string().optional(),
  designation: z.string().max(80).optional().nullable(),
  hourlyRate: z.number().min(0).default(0),
});

export const branchSchema = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(100),
  address: z.string().min(4).max(250),
  city: z.string().min(2).max(60),
  state: z.string().min(2).max(60).default("Maharashtra"),
  pincode: z.string().max(12).optional().nullable(),
  phone: z.string().max(25).optional().nullable(),
  openingHours: z.string().max(40).default("11:30 - 23:30"),
  isActive: z.boolean().optional(),
});

export const settingsSchema = z.object({
  taxRatePercent: z.number().min(0).max(28),
  serviceChargePercent: z.number().min(0).max(20),
  deliveryFee: z.number().min(0).max(500),
  freeDeliveryAbove: z.number().min(0).max(10000),
  packagingFee: z.number().min(0).max(200),
  loyaltyPointsPer100: z.number().min(0).max(100),
  loyaltyPointValue: z.number().min(0.1).max(20),
  minRedeemPoints: z.number().int().min(0).max(5000),
  reservationSlotMinutes: z.number().int().min(30).max(240).default(90),
  maxPartySize: z.number().int().min(2).max(40).default(12),
  demoPaymentsEnabled: z.boolean(),
  receiptFooter: z.string().max(300).optional(),
  kdsDelayedThresholdMin: z.number().int().min(5).max(120).default(18),
  soundAlertsDefault: z.boolean().default(true),
});
