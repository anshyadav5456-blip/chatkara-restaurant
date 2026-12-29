import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/super-admin/login");
  if (user.role !== "SUPER_ADMIN") redirect("/dashboard");
  return <>{children}</>;
}
