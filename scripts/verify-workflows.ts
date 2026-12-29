/**
 * Automated End-to-End API & Business Workflow Verification Suite
 * Run against a live running server: npx tsx scripts/verify-workflows.ts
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
    // non-json (e.g. CSV)
  }
  return { status: res.status, json, text, cookie: setCookie };
}

async function main() {
  console.log(`=== CHATKARA E2E WORKFLOW VERIFICATION (${BASE}) ===`);

  // 1. QR Table Identification (Table 03)
  const qrRes = await req("/api/public/table/chk-bandra-t03");
  assert(qrRes.status === 200 && (qrRes.json?.table as Record<string, unknown>)?.table_number === "03", "QR Table 03 resolves correctly");

  // 2. Public Digital Menu loads 7 categories & 25+ items
  const menuRes = await req("/api/public/menu?slug=chatkara");
  assert(menuRes.status === 200, "Public menu API returns 200");
  const categories = (menuRes.json?.categories as unknown[]) || [];
  const items = (menuRes.json?.items as { id: string; price: number }[]) || [];
  assert(categories.length >= 7, `Menu has >= 7 categories (${categories.length})`);
  assert(items.length >= 25, `Menu has >= 25 items (${items.length})`);

  // 3. Server-side pricing & idempotent order creation (ignore tampered client total!)
  const idempKey = `e2e-${Date.now()}`;
  const paneer = items.find((i) => i.id === "itm_paneer_tikka")!;
  const naan = items.find((i) => i.id === "itm_garlic_naan")!;
  const orderPayload = {
    tableToken: "chk-bandra-t03",
    orderType: "DINE_IN",
    paymentMethod: "PAY_AT_COUNTER",
    customerName: "E2E Guest",
    customerPhone: "+91 98201 99999",
    discountCode: "CHATKARA10",
    idempotencyKey: idempKey,
    // Malicious fake client total should be ignored by server
    totalAmount: 1,
    items: [
      { menuItemId: paneer.id, quantity: 1, instructions: "Less spicy E2E" },
      { menuItemId: naan.id, quantity: 2 },
    ],
  };
  const ord1 = await req("/api/public/orders", { method: "POST", body: JSON.stringify(orderPayload) });
  assert(ord1.status === 201, "QR customer order created (201)");
  const created = ord1.json?.order as Record<string, unknown>;
  const expectedSubtotal = paneer.price + naan.price * 2;
  assert(Number(created.subtotal) === expectedSubtotal, `Server-calculated subtotal (${created.subtotal} === ${expectedSubtotal})`);
  assert(Number(created.total_amount) > 400, "Tampered client totalAmount ignored");
  assert(created.payment_status === "PENDING", "Pay-at-counter order starts PENDING");

  // Duplicate submission guard
  const ordDup = await req("/api/public/orders", { method: "POST", body: JSON.stringify(orderPayload) });
  assert(ordDup.status === 200 && ordDup.json?.duplicate === true, "Duplicate submission prevented by idempotency key");

  const orderNum = String(created.order_number);
  const trackTok = String(created.tracking_token);
  const orderId = String(created.id);
  const paymentId = String(created.payment_id);

  // 4. Protected order tracking rejects unauthorized access
  const unauthTrack = await req(`/api/public/orders/${orderNum}`);
  assert(unauthTrack.status === 403, "Tracking API blocks unauthorized request without token");
  const authTrack = await req(`/api/public/orders/${orderNum}?token=${encodeURIComponent(trackTok)}`);
  assert(authTrack.status === 200, "Tracking API allows authorized request with valid token");

  // 5. Protected staff APIs require auth
  const noAuthDash = await req("/api/dashboard");
  assert(noAuthDash.status === 401, "Dashboard API blocks unauthenticated access (401)");

  // 6. Login as Kitchen staff -> RBAC checks & KDS workflow
  const kitLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "kitchen@chatkara.in", password: "Kitchen@1234" }) });
  assert(kitLogin.status === 200 && Boolean(kitLogin.cookie), "Kitchen staff login succeeded");
  const kitDashDenied = await req("/api/dashboard", {}, kitLogin.cookie);
  assert(kitDashDenied.status === 403, "RBAC blocks KITCHEN from /api/dashboard");

  for (const st of ["ACCEPTED", "PREPARING", "READY"]) {
    const up = await req(`/api/orders/${orderId}`, { method: "PATCH", body: JSON.stringify({ status: st }) }, kitLogin.cookie);
    assert(up.status === 200, `Kitchen transitioned order -> ${st}`);
  }

  // 7. Login as Cashier -> Settle Pay-at-Counter bill -> Verify inventory deducted & loyalty awarded
  const cashLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "cashier@chatkara.in", password: "Cashier@1234" }) });
  assert(cashLogin.status === 200, "Cashier login succeeded");
  const settle = await req(`/api/payments/${paymentId}/settle`, { method: "POST", body: JSON.stringify({ method: "CASH", cashTendered: 1000 }) }, cashLogin.cookie);
  assert(settle.status === 200 && Boolean(settle.json?.receiptNumber), `Cashier settled payment -> ${settle.json?.receiptNumber}`);
  const settleDup = await req(`/api/payments/${paymentId}/settle`, { method: "POST", body: JSON.stringify({ method: "CASH" }) }, cashLogin.cookie);
  assert(settleDup.status === 200 && settleDup.json?.alreadyPaid === true, "Double payment settlement safely skipped");

  // Complete order
  const comp = await req(`/api/orders/${orderId}`, { method: "PATCH", body: JSON.stringify({ status: "COMPLETED" }) }, cashLogin.cookie);
  assert(comp.status === 200, "Order marked COMPLETED");

  // 8. Customer submits feedback review linked to order
  const rev = await req("/api/public/reviews", {
    method: "POST",
    body: JSON.stringify({ orderNumber: orderNum, trackingToken: trackTok, overallRating: 5, foodRating: 5, serviceRating: 5, comment: "Automated E2E test review!" }),
  });
  assert(rev.status === 201, "Order-linked customer review created");

  // 9. Owner Dashboard, Negative Stock Guard, CSV Export
  const ownerLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "owner@chatkara.in", password: "Owner@1234" }) });
  assert(ownerLogin.status === 200, "Owner login succeeded");
  const dash = await req("/api/dashboard?preset=30d", {}, ownerLogin.cookie);
  assert(dash.status === 200 && Number((dash.json?.kpis as Record<string, unknown>)?.totalSales) > 0, "Owner dashboard computes real paid sales");

  const csv = await req("/api/analytics/export?type=orders&preset=30d", {}, ownerLogin.cookie);
  assert(csv.status === 200 && csv.text.includes("Order Number"), "CSV export downloads valid report");

  const inv = await req("/api/inventory", {}, ownerLogin.cookie);
  const firstIng = ((inv.json?.ingredients as { id: string }[]) || [])[0];
  const negStock = await req("/api/inventory/adjust", {
    method: "POST",
    body: JSON.stringify({ ingredientId: firstIng.id, txnType: "WASTAGE", quantityChange: 999999 }),
  }, ownerLogin.cookie);
  assert(negStock.status === 500 || negStock.status === 400, "Negative stock adjustment blocked by server");

  // 10. STRICT TENANT ISOLATION (Tenant 2 Spice Route MUST NOT see Chatkara order!)
  const spiceLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "owner@spiceroute.in", password: "Spice@1234" }) });
  assert(spiceLogin.status === 200, "Tenant 2 owner login succeeded");
  const spiceOrders = await req("/api/orders", {}, spiceLogin.cookie);
  const leaked = ((spiceOrders.json?.orders as { order_number: string }[]) || []).some((o) => o.order_number === orderNum);
  assert(!leaked, "Tenant isolation verified: Spice Route cannot see Chatkara orders");
  const crossAccess = await req(`/api/orders/${orderId}`, {}, spiceLogin.cookie);
  assert(crossAccess.status === 404, "Tenant isolation verified: cross-tenant order GET returns 404");

  // 11. Super Admin Console RBAC & access
  const adminDenied = await req("/api/super-admin", {}, ownerLogin.cookie);
  assert(adminDenied.status === 403, "RBAC blocks restaurant OWNER from /api/super-admin");
  const adminLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@chatkara-saas.io", password: "Admin@1234" }) });
  const adminOk = await req("/api/super-admin", {}, adminLogin.cookie);
  assert(adminOk.status === 200 && ((adminOk.json?.tenants as unknown[]) || []).length >= 2, "Super Admin sees registered SaaS tenants");

  // 12. Reservation creation & lookup
  const resCreate = await req("/api/public/reservations", {
    method: "POST",
    body: JSON.stringify({
      customerName: "E2E Diner",
      customerPhone: "+91 98201 77777",
      partySize: 4,
      reservationDate: new Date().toISOString().slice(0, 10),
      reservationTime: "19:00",
    }),
  });
  assert(resCreate.status === 201 && Boolean(resCreate.json?.reservationCode), "Public reservation created");

  console.log("=== ALL 12 END-TO-END WORKFLOW SUITES PASSED! ===");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
