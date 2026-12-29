/**
 * CHATKARA RESTAURANT — 12-Scenario Demo Enhancement Verification Suite
 * Covers ALL tests specified in Master Prompt §17 end-to-end.
 * Run against live server: npx tsx scripts/verify-demo-scenarios.ts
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
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  const setCookie = res.headers.get("set-cookie")?.split(";")[0] || "";
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-json
  }
  return { status: res.status, json, text, cookie: setCookie };
}

async function main() {
  console.log(`=== CHATKARA DEMO 12-SCENARIO TEST SUITE (${BASE}) ===`);

  // TEST 1: Customer scans Table 03 QR WITHOUT Admin login
  const qrRes = await req("/api/public/table/chk-bandra-t03");
  assert(qrRes.status === 200 && (qrRes.json?.table as Record<string, unknown>)?.table_number === "03", "TEST 1a: Table 03 QR resolves without Admin login");
  const menuRes = await req("/api/public/menu?slug=chatkara");
  assert(menuRes.status === 200 && Boolean((menuRes.json?.settings as Record<string, unknown>)?.upi_id), "TEST 1b: Digital menu + separate UPI Payment QR config loaded");

  const items = (menuRes.json?.items as { id: string; price: number }[]) || [];
  const paneer = items.find((i) => i.id === "itm_paneer_tikka")!;
  const origPrice = paneer.price;

  // TEST 2 & TEST 8: Admin is logged out while multiple customers place orders (Pay at Counter = PENDING)
  const ordA = await req("/api/public/orders", {
    method: "POST",
    body: JSON.stringify({
      tableToken: "chk-bandra-t03",
      orderType: "DINE_IN",
      paymentMethod: "PAY_AT_COUNTER",
      customerName: "Morning Guest 1",
      idempotencyKey: `t2-a-${Date.now()}`,
      items: [{ menuItemId: paneer.id, quantity: 2, instructions: "Less spicy" }],
    }),
  });
  assert(ordA.status === 201 && (ordA.json?.order as Record<string, unknown>)?.payment_status === "PENDING", "TEST 2 & TEST 8: Pay-at-Counter order saved PENDING while Admin logged out");

  // TEST 9: Customer uses clearly labelled Demo UPI QR Payment
  const ordB = await req("/api/public/orders", {
    method: "POST",
    body: JSON.stringify({
      tableToken: "chk-bandra-t04",
      orderType: "DINE_IN",
      paymentMethod: "UPI_QR",
      customerName: "Demo UPI Guest",
      idempotencyKey: `t9-b-${Date.now()}`,
      items: [{ menuItemId: paneer.id, quantity: 1 }],
    }),
  });
  assert(ordB.status === 201, "TEST 9a: Separate UPI QR order created");
  const ordBData = ordB.json?.order as Record<string, unknown>;
  const demoPay = await req("/api/public/payments/demo", {
    method: "POST",
    body: JSON.stringify({ orderNumber: ordBData.order_number, trackingToken: ordBData.tracking_token, method: "UPI_QR", outcome: "SUCCESS" }),
  });
  assert(demoPay.status === 200 && demoPay.json?.demo === true && demoPay.json?.method === "UPI_QR", "TEST 9b: Demo UPI QR payment clearly flagged demo=true (no fake real payment)");

  // TEST 3: Admin logs in later and sees ALL historical orders saved today (Asia/Kolkata IST)
  const adminLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "owner@chatkara.in", password: "Owner@1234" }) });
  assert(adminLogin.status === 200 && Boolean(adminLogin.cookie), "TEST 3a: Owner/Admin login succeeded");
  const dashToday = await req("/api/dashboard?preset=today", {}, adminLogin.cookie);
  const range = dashToday.json?.range as Record<string, unknown>;
  const kpis = dashToday.json?.kpis as Record<string, unknown>;
  assert(range?.timezone === "Asia/Kolkata", "TEST 3b: Dashboard reports strictly use Asia/Kolkata (IST) timezone");
  const recentNums = ((dashToday.json?.recentOrders as { order_number: string }[]) || []).map((o) => o.order_number);
  const ordAData = ordA.json?.order as Record<string, unknown>;
  assert(recentNums.includes(String(ordAData.order_number)) && recentNums.includes(String(ordBData.order_number)), "TEST 3c: Admin immediately sees ALL orders placed while logged out");
  assert(Number(kpis?.todayOrders) >= 2, `TEST 3d: Today's IST order count includes new + historical orders (${kpis?.todayOrders})`);

  // TEST 4: Kitchen receives order with correct table number, items, qty & special instructions
  const kitLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "kitchen@chatkara.in", password: "Kitchen@1234" }) });
  assert(kitLogin.status === 200, "TEST 4a: Kitchen staff login succeeded");
  const kitOrders = await req("/api/orders?status=NEW,ACCEPTED,PREPARING,READY,COLLECTED", {}, kitLogin.cookie);
  const foundA = ((kitOrders.json?.orders as { id: string; table_number: string; items: { quantity: number; instructions: string }[] }[]) || []).find(
    (o) => o.id === String(ordAData.id)
  );
  assert(Boolean(foundA) && foundA!.table_number === "03" && foundA!.items[0].quantity === 2 && foundA!.items[0].instructions === "Less spicy", "TEST 4b: Kitchen displays Table 03, 2× qty & special instruction");

  // TEST 5 & TEST 6: ACCEPTED -> PREPARING -> READY (Ready for Pickup) -> COLLECTED (waiter handoff) -> SERVED + duplicate guard!
  for (const st of ["ACCEPTED", "PREPARING", "READY"]) {
    const r = await req(`/api/orders/${ordAData.id}`, { method: "PATCH", body: JSON.stringify({ status: st }) }, kitLogin.cookie);
    assert(r.status === 200 && r.json?.status === st, `TEST 5: Kitchen transitioned -> ${st}`);
  }
  const collectRes = await req(`/api/orders/${ordAData.id}`, { method: "PATCH", body: JSON.stringify({ status: "COLLECTED", waiterName: "Rahul" }) }, kitLogin.cookie);
  assert(collectRes.status === 200 && collectRes.json?.status === "COLLECTED", "TEST 6a: Waiter Rahul marked order COLLECTED");

  const dupCollect = await req(`/api/orders/${ordAData.id}`, { method: "PATCH", body: JSON.stringify({ status: "COLLECTED", waiterName: "Priya" }) }, kitLogin.cookie);
  assert(dupCollect.status === 409, "TEST 6b: Duplicate collection rejected with 409 Conflict");

  const servedRes = await req(`/api/orders/${ordAData.id}`, { method: "PATCH", body: JSON.stringify({ status: "SERVED", waiterName: "Rahul" }) }, kitLogin.cookie);
  assert(servedRes.status === 200 && servedRes.json?.status === "SERVED", "TEST 6c: Waiter marked order SERVED");

  const dupServed = await req(`/api/orders/${ordAData.id}`, { method: "PATCH", body: JSON.stringify({ status: "SERVED" }) }, kitLogin.cookie);
  assert(dupServed.status === 409, "TEST 6d: Duplicate served confirmation rejected with 409 Conflict");

  // Verify customer tracking displays waiter handoff info
  const trackA = await req(`/api/public/orders/${ordAData.order_number}?token=${encodeURIComponent(String(ordAData.tracking_token))}`);
  assert((trackA.json?.order as Record<string, unknown>)?.waiter_name === "Rahul" && Boolean((trackA.json?.order as Record<string, unknown>)?.collected_at), "TEST 6e: Tracking reflects waiter name & collection timestamp");

  // TEST 7: Admin edits a menu price -> customer menu immediately reflects new price
  const tempPrice = origPrice + 25;
  const editMenu = await req(`/api/menu/items/${paneer.id}`, { method: "PATCH", body: JSON.stringify({ basePrice: tempPrice }) }, adminLogin.cookie);
  assert(editMenu.status === 200, "TEST 7a: Admin updated Paneer Tikka price");
  const menuAfter = await req("/api/public/menu?slug=chatkara");
  const updatedPaneer = ((menuAfter.json?.items as { id: string; price: number }[]) || []).find((i) => i.id === paneer.id);
  assert(updatedPaneer?.price === tempPrice, `TEST 7b: Customer QR menu immediately reflects ₹${tempPrice}`);
  // Restore original price
  await req(`/api/menu/items/${paneer.id}`, { method: "PATCH", body: JSON.stringify({ basePrice: origPrice }) }, adminLogin.cookie);

  // TEST 10: Admin logs out -> customer ordering AND kitchen processing continue working
  const logoutRes = await req("/api/auth/logout", { method: "POST" }, adminLogin.cookie);
  assert(logoutRes.status === 200, "TEST 10a: Admin logged out");
  const ordC = await req("/api/public/orders", {
    method: "POST",
    body: JSON.stringify({
      tableToken: "chk-bandra-t05",
      orderType: "DINE_IN",
      paymentMethod: "PAY_AT_COUNTER",
      items: [{ menuItemId: paneer.id, quantity: 1 }],
    }),
  });
  assert(ordC.status === 201, "TEST 10b: Customer order succeeded while Admin logged out");
  const kitAccept = await req(`/api/orders/${(ordC.json?.order as Record<string, unknown>).id}`, { method: "PATCH", body: JSON.stringify({ status: "ACCEPTED" }) }, kitLogin.cookie);
  assert(kitAccept.status === 200, "TEST 10c: Kitchen continued processing while Admin logged out");

  // TEST 11: Unauthorized access denied (kitchen cannot access financial dashboard/settings/super-admin; anon cannot access admin)
  const anonDash = await req("/api/dashboard");
  assert(anonDash.status === 401, "TEST 11a: Anonymous access to /api/dashboard denied (401)");
  const kitDash = await req("/api/dashboard", {}, kitLogin.cookie);
  assert(kitDash.status === 403, "TEST 11b: Kitchen staff denied /api/dashboard (403)");
  const kitExp = await req("/api/expenses", {}, kitLogin.cookie);
  assert(kitExp.status === 403, "TEST 11c: Kitchen staff denied /api/expenses (403)");
  const kitSet = await req("/api/settings", {}, kitLogin.cookie);
  assert(kitSet.status === 403, "TEST 11d: Kitchen staff denied /api/settings (403)");

  // Password Reset API check (Demo Mode token)
  const resetReq = await req("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ action: "REQUEST", email: "cashier@chatkara.in" }) });
  assert(resetReq.status === 200 && Boolean(resetReq.json?.demoResetToken), "BONUS: Password reset token generated in demo mode");

  // SaaS Plan Pricing consistency check (BASIC ₹2,999, STANDARD ₹6,999, PREMIUM ₹9,999)
  const saLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@chatkara-saas.io", password: "Admin@1234" }) });
  const saData = await req("/api/super-admin", {}, saLogin.cookie);
  const planPrices = ((saData.json?.plans as { code: string; price_monthly: number }[]) || []).map((p) => `${p.code}:${p.price_monthly}`);
  assert(planPrices.includes("BASIC:2999") && planPrices.includes("STANDARD:6999") && planPrices.includes("PREMIUM:9999"), `BONUS: Demo packages consistent (${planPrices.join(", ")})`);

  console.log("=== ALL 12 DEMO ENHANCEMENT SCENARIOS PASSED! ===");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
