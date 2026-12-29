import type { Metadata } from "next";
import { RoleLoginForm } from "@/components/auth/RoleLoginForm";

export const metadata: Metadata = {
  title: "Kitchen Display Sign In — Chatkara Restaurant",
  robots: { index: false, follow: false },
};

export default function KitchenLoginPage() {
  return <RoleLoginForm portal="KITCHEN" />;
}
