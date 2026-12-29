/**
 * CHATKARA RESTAURANT — Focused 3-View Verification Suite
 * Verifies: 1 Owner + 1 Manager + 1 Customer QR Ordering System
 * Run against live server: npx tsx scripts/verify-3view-flow.ts
 */

export {};

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";

function assert(cond: unknown, msg: string) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    process.exit(1);
  }
  console.log(`PASS: ${msg}`);
}

async function req(path: string, opts: RequestInit = {}, cookie = "") {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(opts.headers as Record<string, string>) };
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${BASE}${path}`, { redirect: "manual", ...opts, headers });
  const setCookie = res.headers.get("set-cookie")?.split(";")[0] || "";
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-json
  }
  return { status: res.status, json, text, cookie: setCookie, location: res.headers.get("location") || "" };
}

async function main() {
  console.log(`=== CHATKARA 3-VIEW FLOW TEST (${BASE}) ===`);

  // 1. Landing page & dedicated login pages
  const home = await req("/");
  assert(home.status === 200, "Landing page returns 200");
  assert(home.text.includes("Order via Table 03 QR") && !home.text.includes('href="/owner/login"') && !home.text.includes('href="/manager/login"') && !home.text.includes('href="/login"'), "Landing page shows Customer QR Ordering and hides Owner/Manager login links");
  assert(!home.text.includes('href="/super-admin"') && !home.text.includes('href="/delivery"') && !home.text.includes('href="/reservations"') && !home.text.includes('href="/register"'), "Landing page has zero links to hidden portals");

  assert((await req("/owner/login")).status === 200, "/owner/login returns 200");
  assert((await req("/manager/login")).status === 200, "/manager/login returns 200");
  assert((await req("/login")).status === 200, "/login gateway returns 200");

  // 2. Hidden public portals redirect cleanly
  for (const p of ["/super-admin", "/delivery", "/reservations", "/register"]) {
    const r = await req(p);
    assert(r.status === 307 || r.status === 308, `Hidden portal ${p} redirects cleanly (${r.status} -> ${r.location})`);
  }

  // 3. Separate login portal role enforcement
  const ownerWrong = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "owner@chatkara.in", password: "Owner@1234", expectedRole: "MANAGER" }) });
  assert(ownerWrong.status === 403, "Owner rejected on Manager Login portal (403)");

  const mgrWrong = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "manager@chatkara.in", password: "Manager@1234", expectedRole: "OWNER" }) });
  assert(mgrWrong.status === 403, "Manager rejected on Owner Login portal (403)");

  const kitBlocked = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "kitchen@chatkara.in", password: "Kitchen@1234" }) });
  assert(kitBlocked.status === 403, "Extra Kitchen account blocked in 3-view workspace (403)");

  const cashBlocked = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "cashier@chatkara.in", password: "Cashier@1234" }) });
  assert(cashBlocked.status === 403, "Extra Cashier account blocked in 3-view workspace (403)");

  // 4. Customer QR order while nobody logged in
  const tbl = await req("/api/public/table/chk-bandra-t03");
  assert(tbl.status === 200 && (tbl.json?.table as Record<string, unknown>)?.table_number === "03", "Customer Table 03 QR resolves without login");
  const ordRes = await req("/api/public/orders", {
    method: "POST",
    body: JSON.stringify({
      tableToken: "chk-bandra-t03",
      orderType: "DINE_IN",
      paymentMethod: "PAY_AT_COUNTER",
      customerName: "3-View Guest",
      idempotencyKey: `3v-${Date.now()}`,
      items: [{ menuItemId: "itm_paneer_tikka", quantity: 1 }],
    }),
  });
  assert(ordRes.status === 201, "Customer QR order placed successfully (201)");
  const order = ordRes.json?.order as Record<string, unknown>;

  // 5. Manager logs in at /manager/login -> lands on /dashboard/orders -> runs full workflow + Mark Paid
  const mgrLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "manager@chatkara.in", password: "Manager@1234", expectedRole: "MANAGER" }) });
  assert(mgrLogin.status === 200 && mgrLogin.json?.redirectTo === "/dashboard/orders", "Manager login succeeds & routes to /dashboard/orders");

  for (const st of ["ACCEPTED", "PREPARING", "READY", "COLLECTED", "SERVED"]) {
    const r = await req(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ status: st, waiterName: "Rahul" }) }, mgrLogin.cookie);
    assert(r.status === 200 && r.json?.status === st, `Manager transitioned order -> ${st}`);
  }

  const mgrOrders = await req("/api/orders?status=ALL&limit=10", {}, mgrLogin.cookie);
  const found = ((mgrOrders.json?.orders as { id: string; payment_id: string }[]) || []).find((o) => o.id === String(order.id));
  assert(Boolean(found?.payment_id), "Manager orders API returns payment_id for inline Mark Paid");

  const settle = await req(`/api/payments/${found!.payment_id}/settle`, { method: "POST", body: JSON.stringify({ method: "CASH" }) }, mgrLogin.cookie);
  assert(settle.status === 200, "Manager settled Pay-at-Counter payment from Orders Desk");

  // 6. Owner logs in at /owner/login -> lands on /dashboard -> sees order in IST today report
  const ownerLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "owner@chatkara.in", password: "Owner@1234", expectedRole: "OWNER" }) });
  assert(ownerLogin.status === 200 && ownerLogin.json?.redirectTo === "/dashboard", "Owner login succeeds & routes to /dashboard");

  const dash = await req("/api/dashboard?preset=today", {}, ownerLogin.cookie);
  const recentNums = ((dash.json?.recentOrders as { order_number: string }[]) || []).map((o) => o.order_number);
  assert(recentNums.includes(String(order.order_number)), "Owner dashboard immediately shows order settled by Manager");

  console.log("=== ALL 3-VIEW CHECKS PASSED! ===");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
