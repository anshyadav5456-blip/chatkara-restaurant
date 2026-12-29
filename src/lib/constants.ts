export const BRAND = {
  name: "CHATKARA RESTAURANT",
  shortName: "Chatkara",
  tagline: "Modern Indian Hospitality, Operating at Real-Time Scale.",
  colors: {
    charcoal: "#171717",
    cream: "#F8F6F1",
    white: "#FFFFFF",
    orange: "#E87932",
    gold: "#C49A55",
    softGrey: "#EAEAEA",
  },
} as const;

export const ROLES = [
  "SUPER_ADMIN",
  "OWNER",
  "MANAGER",
  "CASHIER",
  "KITCHEN",
  "DELIVERY",
] as const;

export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "dashboard:view",
  "analytics:view",
  "analytics:export",
  "orders:view",
  "orders:create",
  "orders:update",
  "orders:cancel",
  "kds:view",
  "kds:update",
  "pos:view",
  "payments:view",
  "payments:settle",
  "payments:refund",
  "tables:view",
  "tables:manage",
  "reservations:view",
  "reservations:manage",
  "menu:view",
  "menu:manage",
  "inventory:view",
  "inventory:manage",
  "expenses:view",
  "expenses:manage",
  "customers:view",
  "customers:manage",
  "loyalty:manage",
  "reviews:view",
  "reviews:manage",
  "delivery:view",
  "delivery:manage",
  "delivery:self",
  "staff:view",
  "staff:manage",
  "attendance:self",
  "printing:use",
  "insights:view",
  "notifications:view",
  "branches:manage",
  "settings:manage",
  "audit:view",
  "super_admin:access",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  SUPER_ADMIN: [
    "super_admin:access",
    "audit:view",
    "notifications:view",
  ],
  OWNER: [
    "dashboard:view",
    "analytics:view",
    "analytics:export",
    "orders:view",
    "orders:create",
    "orders:update",
    "orders:cancel",
    "kds:view",
    "kds:update",
    "pos:view",
    "payments:view",
    "payments:settle",
    "payments:refund",
    "tables:view",
    "tables:manage",
    "reservations:view",
    "reservations:manage",
    "menu:view",
    "menu:manage",
    "inventory:view",
    "inventory:manage",
    "expenses:view",
    "expenses:manage",
    "customers:view",
    "customers:manage",
    "loyalty:manage",
    "reviews:view",
    "reviews:manage",
    "delivery:view",
    "delivery:manage",
    "staff:view",
    "staff:manage",
    "attendance:self",
    "printing:use",
    "insights:view",
    "notifications:view",
    "branches:manage",
    "settings:manage",
    "audit:view",
  ],
  MANAGER: [
    "dashboard:view",
    "analytics:view",
    "analytics:export",
    "orders:view",
    "orders:create",
    "orders:update",
    "orders:cancel",
    "kds:view",
    "kds:update",
    "pos:view",
    "payments:view",
    "payments:settle",
    "payments:refund",
    "tables:view",
    "tables:manage",
    "reservations:view",
    "reservations:manage",
    "menu:view",
    "menu:manage",
    "inventory:view",
    "inventory:manage",
    "expenses:view",
    "expenses:manage",
    "customers:view",
    "customers:manage",
    "loyalty:manage",
    "reviews:view",
    "reviews:manage",
    "delivery:view",
    "delivery:manage",
    "staff:view",
    "staff:manage",
    "attendance:self",
    "printing:use",
    "insights:view",
    "notifications:view",
    "settings:manage",
  ],
  CASHIER: [
    "dashboard:view",
    "orders:view",
    "orders:create",
    "orders:update",
    "orders:cancel",
    "pos:view",
    "payments:view",
    "payments:settle",
    "payments:refund",
    "tables:view",
    "reservations:view",
    "menu:view",
    "customers:view",
    "printing:use",
    "attendance:self",
    "notifications:view",
  ],
  KITCHEN: [
    "orders:view",
    "kds:view",
    "kds:update",
    "menu:view",
    "inventory:view",
    "printing:use",
    "attendance:self",
    "notifications:view",
  ],
  DELIVERY: [
    "orders:view",
    "delivery:self",
    "attendance:self",
    "notifications:view",
  ],
};

export const ORDER_TYPES = ["DINE_IN", "TAKEAWAY", "DELIVERY"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_STATUSES = [
  "AWAITING_PAYMENT",
  "NEW",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "COLLECTED",
  "OUT_FOR_DELIVERY",
  "SERVED",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = [
  "CASH",
  "PAY_AT_COUNTER",
  "UPI",
  "UPI_QR",
  "CARD",
  "RAZORPAY_ONLINE",
  "RAZORPAY_DEMO",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const TABLE_STATUSES = [
  "AVAILABLE",
  "OCCUPIED",
  "ORDER_PENDING",
  "PREPARING",
  "BILL_PENDING",
  "RESERVED",
] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export const RESERVATION_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "SEATED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const EXPENSE_CATEGORIES = [
  "INGREDIENT_PURCHASES",
  "STAFF_EXPENSES",
  "RENT",
  "ELECTRICITY",
  "MAINTENANCE",
  "PACKAGING",
  "DELIVERY_EXPENSES",
  "MARKETING",
  "OTHER",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const LOYALTY_TIERS = ["REGULAR", "SILVER", "GOLD", "PLATINUM"] as const;
export type LoyaltyTier = (typeof LOYALTY_TIERS)[number];

export const COMPLAINT_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getHomeRouteForRole(role: Role): string {
  switch (role) {
    case "OWNER":
      return "/dashboard";
    case "MANAGER":
      return "/dashboard/orders";
    case "SUPER_ADMIN":
      return "/super-admin";
    case "KITCHEN":
      return "/dashboard/kds";
    case "CASHIER":
      return "/dashboard/pos";
    case "DELIVERY":
      return "/delivery";
    default:
      return "/dashboard/orders";
  }
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  OWNER: "Owner",
  MANAGER: "Manager",
  CASHIER: "Cashier",
  KITCHEN: "Kitchen Staff",
  DELIVERY: "Delivery Partner",
};
