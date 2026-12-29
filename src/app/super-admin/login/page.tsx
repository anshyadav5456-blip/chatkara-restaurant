import type { Metadata } from "next";
import { RoleLoginForm } from "@/components/auth/RoleLoginForm";

export const metadata: Metadata = {
  title: "VELTRX Super Admin Sign In",
  robots: { index: false, follow: false },
};

export default function SuperAdminLoginPage() {
  return <RoleLoginForm portal="SUPER_ADMIN" />;
}
