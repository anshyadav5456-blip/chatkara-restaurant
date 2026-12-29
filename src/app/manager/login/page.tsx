import type { Metadata } from "next";
import { RoleLoginForm } from "@/components/auth/RoleLoginForm";

export const metadata: Metadata = {
  title: "Manager Access — Chatkara Restaurant",
  robots: { index: false, follow: false },
};

export default function ManagerLoginPage() {
  return <RoleLoginForm portal="MANAGER" />;
}
