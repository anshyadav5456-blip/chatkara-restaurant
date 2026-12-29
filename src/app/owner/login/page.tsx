import type { Metadata } from "next";
import { RoleLoginForm } from "@/components/auth/RoleLoginForm";

export const metadata: Metadata = {
  title: "Owner Access — Chatkara Restaurant",
  robots: { index: false, follow: false },
};

export default function OwnerLoginPage() {
  return <RoleLoginForm portal="OWNER" />;
}
