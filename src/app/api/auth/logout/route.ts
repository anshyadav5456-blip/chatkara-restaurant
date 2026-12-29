import { NextRequest, NextResponse } from "next/server";
import {
  BRANCH_COOKIE_NAME,
  revokeSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    revokeSessionToken(token);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  res.cookies.delete(BRANCH_COOKIE_NAME);
  return res;
}
