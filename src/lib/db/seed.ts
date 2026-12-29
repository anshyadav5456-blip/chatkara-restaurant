import type Database from "better-sqlite3";
import { hashPassword } from "@/lib/auth/password";
import { calculateLoyaltyTier, generateId, roundMoney } from "@/lib/utils";

export function seedDatabase(db: Database.Database): void {
  const seedTx = db.transaction(() => {
    const now = new Date();
    const isoDaysAgo = (days: number, hour = 13, minute = 0): string => {
      const d = new Date(now);
      d.setDate(d.getDate() - days);
      d.setHours(hour, minute, 0, 0);
      return d.toISOString();
    };
    const dateDaysAgo = (days: number): string => {
      const d = new Date(now);
      d.setDate(d.getDate() - days);
      return d.toISOString().slice(0, 10);
    };

    // 1. SaaS Plans
    const planStarter = "plan_starter";
    const planGrowth = "plan_growth";
    const planEnterprise = "plan_enterprise";
    const insertPlan = db.prepare(`
      INSERT OR IGNORE INTO plans (id, code, name, price_monthly, max_branches, max_tables, max_staff, max_menu_items, features_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertPlan.run(
      planStarter,
      "BASIC",
      "Basic",
      2999,
      1,
      15,
      12,
      80,
      JSON.stringify(["QR Digital Menu", "Admin Menu Editor", "Kitchen Display (KDS)", "Basic Analytics"])
    );
    insertPlan.run(
      planGrowth,
      "STANDARD",
      "Standard",
      6999,
      3,
      50,
      40,
      250,
      JSON.stringify(["Multi-Branch", "Inventory & Recipes", "Waiter Handoff & POS", "Loyalty & CRM", "Historical IST Reports"])
    );
    insertPlan.run(
      planEnterprise,
      "PREMIUM",
      "Premium",
      9999,
      25,
      250,
      200,
      1000,
      JSON.stringify(["AI Business Insights", "Dedicated Support", "Custom Domain Ready", "Priority SLA", "Multi-Tenant API"])
    );

    // 2. Restaurants (2 tenants to prove strict tenant isolation)
    const restChatkara = "rest_chatkara";
    const restSpice = "rest_spiceroute";
    const insertRest = db.prepare(`
      INSERT INTO restaurants (id, slug, name, legal_name, tagline, phone, email, gstin, fssai_license, status, is_demo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertRest.run(
      restChatkara,
      "chatkara",
      "Chatkara Restaurant",
      "Chatkara Hospitality Pvt. Ltd.",
      "Modern Indian Kitchen & Royal Tandoor",
      "+91 22 4890 1200",
      "hello@chatkara.in",
      "27AABCC1234F1Z5",
      "11524001009842",
      "ACTIVE",
      1
    );
    insertRest.run(
      restSpice,
      "spice-route",
      "Spice Route Bistro",
      "Spice Route Foods LLP",
      "Coastal Plates & Artisanal Curries",
      "+91 80 4123 9900",
      "hello@spiceroute.in",
      "29AADCS5678G1Z9",
      "11224002004511",
      "TRIAL",
      1
    );

    const periodStart = isoDaysAgo(10);
    const periodEnd = isoDaysAgo(-20);
    db.prepare(`
      INSERT INTO subscriptions (id, restaurant_id, plan_id, status, current_period_start, current_period_end, billing_email)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run("sub_chatkara", restChatkara, planGrowth, "ACTIVE", periodStart, periodEnd, "owner@chatkara.in");
    db.prepare(`
      INSERT INTO subscriptions (id, restaurant_id, plan_id, status, current_period_start, current_period_end, billing_email)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run("sub_spice", restSpice, planStarter, "TRIAL", periodStart, periodEnd, "owner@spiceroute.in");

    // 3. Settings
    db.prepare(`
      INSERT INTO restaurant_settings (id, restaurant_id, tax_rate_percent, service_charge_percent, delivery_fee, free_delivery_above, packaging_fee, loyalty_points_per_100, loyalty_point_value, min_redeem_points, demo_payments_enabled, upi_id, payment_qr_note, opening_hours, receipt_footer)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      "set_chatkara",
      restChatkara,
      5.0,
      2.5,
      49.0,
      799.0,
      25.0,
      5.0,
      1.0,
      50,
      1,
      "chatkara.bandra@upi",
      "Scan with GPay / PhonePe / Paytm. Demo mode — no real debit is made.",
      "10:00 - 23:30",
      "Thank you for dining at Chatkara Restaurant! Share your feedback via your order tracking link."
    );
    db.prepare(`
      INSERT INTO restaurant_settings (id, restaurant_id, tax_rate_percent, service_charge_percent, delivery_fee, free_delivery_above, packaging_fee, demo_payments_enabled, upi_id, opening_hours)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run("set_spice", restSpice, 5.0, 0, 40, 600, 20, 1, "spiceroute@upi", "11:00 - 23:00");

    // 4. Branches
    const brBandra = "br_bandra";
    const brBlr = "br_indiranagar";
    const brSpice = "br_spice_main";
    const insertBranch = db.prepare(`
      INSERT INTO branches (id, restaurant_id, code, name, address, city, state, pincode, phone, opening_hours, is_active, is_flagship)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertBranch.run(
      brBandra,
      restChatkara,
      "MUM-BND",
      "Bandra Flagship",
      "14 Linking Road, Bandra West",
      "Mumbai",
      "Maharashtra",
      "400050",
      "+91 22 4890 1201",
      "11:30 - 23:30",
      1,
      1
    );
    insertBranch.run(
      brBlr,
      restChatkara,
      "BLR-IND",
      "Indiranagar Studio",
      "782 12th Main Road, HAL 2nd Stage",
      "Bengaluru",
      "Karnataka",
      "560038",
      "+91 80 4890 2201",
      "12:00 - 23:30",
      1,
      0
    );
    insertBranch.run(
      brSpice,
      restSpice,
      "BLR-KOR",
      "Koramangala Main",
      "4th Block, 80 Feet Road",
      "Bengaluru",
      "Karnataka",
      "560034",
      "+91 80 4123 9901",
      "12:00 - 23:00",
      1,
      1
    );

    // 5. Users (Pre-hashed dev demo accounts across all 6 roles)
    const insertUser = db.prepare(`
      INSERT INTO users (id, restaurant_id, branch_id, email, password_hash, full_name, phone, role, designation, hourly_rate, is_active, is_demo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
    `);
    const uSuper = "usr_super";
    const uOwner = "usr_owner";
    const uManagerB = "usr_mgr_bandra";
    const uManagerBlr = "usr_mgr_blr";
    const uCashier = "usr_cashier";
    const uKitchen = "usr_kitchen";
    const uDelivery1 = "usr_delivery_1";
    const uDelivery2 = "usr_delivery_2";
    const uSpiceOwner = "usr_spice_owner";

    insertUser.run(uSuper, null, null, "admin@chatkara-saas.io", hashPassword("Admin@1234"), "Aarav Mehta", "+91 98200 00001", "SUPER_ADMIN", "Platform Administrator", 0);
    insertUser.run(uOwner, restChatkara, brBandra, "owner@chatkara.in", hashPassword("Owner@1234"), "Vikramaditya Kapoor", "+91 98200 11101", "OWNER", "Founder & Managing Director", 0);
    insertUser.run(uManagerB, restChatkara, brBandra, "manager@chatkara.in", hashPassword("Manager@1234"), "Ananya Deshmukh", "+91 98200 11102", "MANAGER", "General Manager", 420);
    insertUser.run(uManagerBlr, restChatkara, brBlr, "blr.manager@chatkara.in", hashPassword("Manager@1234"), "Karthik Nair", "+91 98450 11103", "MANAGER", "Branch Manager", 400);
    insertUser.run(uCashier, restChatkara, brBandra, "cashier@chatkara.in", hashPassword("Cashier@1234"), "Rohan Kulkarni", "+91 98200 11104", "CASHIER", "Head Cashier", 240);
    insertUser.run(uKitchen, restChatkara, brBandra, "kitchen@chatkara.in", hashPassword("Kitchen@1234"), "Chef Harpreet Singh", "+91 98200 11105", "KITCHEN", "Executive Sous Chef", 360);
    insertUser.run(uDelivery1, restChatkara, brBandra, "delivery@chatkara.in", hashPassword("Delivery@1234"), "Sandeep Yadav", "+91 98200 11106", "DELIVERY", "Senior Delivery Partner", 180);
    insertUser.run(uDelivery2, restChatkara, brBandra, "delivery2@chatkara.in", hashPassword("Delivery@1234"), "Imran Shaikh", "+91 98200 11107", "DELIVERY", "Delivery Partner", 170);
    insertUser.run(uSpiceOwner, restSpice, brSpice, "owner@spiceroute.in", hashPassword("Spice@1234"), "Meera Krishnan", "+91 99000 55501", "OWNER", "Tenant Owner", 0);

    // 6. Tables (Table 01 - Table 10 for Bandra Flagship + 6 for Indiranagar + 4 for Spice Route)
    const insertTable = db.prepare(`
      INSERT INTO restaurant_tables (id, restaurant_id, branch_id, table_number, label, section, capacity, qr_token, status, pos_x, pos_y)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const bandraTableConfigs = [
      { n: "01", sec: "Main Dining", cap: 2, st: "AVAILABLE" },
      { n: "02", sec: "Main Dining", cap: 4, st: "OCCUPIED" },
      { n: "03", sec: "Main Dining", cap: 4, st: "ORDER_PENDING" },
      { n: "04", sec: "Main Dining", cap: 6, st: "PREPARING" },
      { n: "05", sec: "Window Lounge", cap: 2, st: "AVAILABLE" },
      { n: "06", sec: "Window Lounge", cap: 4, st: "BILL_PENDING" },
      { n: "07", sec: "Window Lounge", cap: 4, st: "RESERVED" },
      { n: "08", sec: "Private Terrace", cap: 6, st: "AVAILABLE" },
      { n: "09", sec: "Private Terrace", cap: 8, st: "RESERVED" },
      { n: "10", sec: "Chef's Counter", cap: 2, st: "AVAILABLE" },
    ];
    bandraTableConfigs.forEach((t, idx) => {
      insertTable.run(
        `tbl_bandra_${t.n}`,
        restChatkara,
        brBandra,
        t.n,
        `Table ${t.n}`,
        t.sec,
        t.cap,
        `chk-bandra-t${t.n}`,
        t.st,
        (idx % 5) * 180 + 20,
        Math.floor(idx / 5) * 160 + 20
      );
    });
    for (let i = 1; i <= 6; i++) {
      const n = String(i).padStart(2, "0");
      insertTable.run(
        `tbl_blr_${n}`,
        restChatkara,
        brBlr,
        n,
        `Table ${n}`,
        i <= 4 ? "Main Hall" : "Courtyard",
        i % 2 === 0 ? 4 : 2,
        `chk-blr-t${n}`,
        i === 2 ? "PREPARING" : "AVAILABLE",
        ((i - 1) % 3) * 180 + 20,
        Math.floor((i - 1) / 3) * 160 + 20
      );
    }
    for (let i = 1; i <= 4; i++) {
      const n = String(i).padStart(2, "0");
      insertTable.run(
        `tbl_spice_${n}`,
        restSpice,
        brSpice,
        n,
        `Table ${n}`,
        "Bistro Floor",
        4,
        `spr-t${n}`,
        "AVAILABLE",
        (i - 1) * 180 + 20,
        20
      );
    }

    // 7. Menu Categories (7 required categories for Chatkara)
    const categories = [
      { id: "cat_starters", name: "Starters", slug: "starters", desc: "Tandoor-fired plates & elevated street chaat", order: 1 },
      { id: "cat_indian", name: "Indian Cuisine", slug: "indian-cuisine", desc: "Signature North Indian curries & royal biryanis", order: 2 },
      { id: "cat_main", name: "Main Course", slug: "main-course", desc: "Heirloom gravies, dals & artisan tandoor breads", order: 3 },
      { id: "cat_chinese", name: "Chinese", slug: "chinese", desc: "High-flame Indo-Chinese wok classics", order: 4 },
      { id: "cat_fastfood", name: "Fast Food", slug: "fast-food", desc: "Gourmet brioche burgers, wraps & masala sides", order: 5 },
      { id: "cat_beverages", name: "Beverages", slug: "beverages", desc: "Craft lassis, kulhad chai & sparkling coolers", order: 6 },
      { id: "cat_desserts", name: "Desserts", slug: "desserts", desc: "Warm saffron sweets & contemporary mithai", order: 7 },
    ];
    const insertCat = db.prepare(`
      INSERT INTO menu_categories (id, restaurant_id, name, slug, description, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `);
    for (const c of categories) {
      insertCat.run(c.id, restChatkara, c.name, c.slug, c.desc, c.order);
    }
    insertCat.run("cat_spice_main", restSpice, "Coastal Signatures", "coastal-signatures", "Tenant 2 isolated menu", 1);

    // 8. Menu Items (28 rich items for Chatkara + 2 for Spice Route)
    interface SeedItem {
      id: string;
      cat: string;
      name: string;
      slug: string;
      desc: string;
      img: string;
      price: number;
      cost: number;
      veg: number;
      spice: "MILD" | "MEDIUM" | "SPICY" | "EXTRA_SPICY";
      prep: number;
      allergens: string;
      ingredients: string;
      featured?: number;
      variants?: { name: string; delta: number; def?: number }[];
      addons?: { name: string; price: number }[];
      recipe?: { name: string; qty: number; unit: string }[];
    }

    const menuSeed: SeedItem[] = [
      // Starters (5)
      {
        id: "itm_paneer_tikka", cat: "cat_starters", name: "Smoked Paneer Tikka", slug: "smoked-paneer-tikka",
        desc: "House-pressed malai cottage cheese marinated in Kashmiri chilli & hung curd, charred in our clay tandoor.",
        img: "/images/menu/paneer-tikka.jpg", price: 360, cost: 115, veg: 1, spice: "MEDIUM", prep: 14,
        allergens: "Dairy", ingredients: "Paneer, Hung Curd, Kashmiri Chilli, Bell Peppers, Pickled Onion", featured: 1,
        variants: [{ name: "Regular (6 pcs)", delta: 0, def: 1 }, { name: "Large Platter (10 pcs)", delta: 160 }],
        addons: [{ name: "Extra Mint Chutney", price: 30 }, { name: "Truffle Malai Glaze", price: 65 }],
        recipe: [{ name: "Fresh Paneer", qty: 0.22, unit: "kg" }, { name: "Heavy Cream & Curd", qty: 0.08, unit: "l" }, { name: "Kashmiri Spice Blend", qty: 0.02, unit: "kg" }],
      },
      {
        id: "itm_samosa_chaat", cat: "cat_starters", name: "Heirloom Samosa Chaat", slug: "heirloom-samosa-chaat",
        desc: "Flaky spiced potato samosas crushed with saffron yogurt, aged tamarind chutney, mint emulsion & ruby pomegranate.",
        img: "/images/menu/samosa-chaat.jpg", price: 245, cost: 68, veg: 1, spice: "MEDIUM", prep: 10,
        allergens: "Gluten, Dairy", ingredients: "Potatoes, Wheat Pastry, Curd, Tamarind, Pomegranate, Sev", featured: 1,
        addons: [{ name: "Extra Whipped Curd", price: 35 }, { name: "Spiced Chana Topping", price: 45 }],
        recipe: [{ name: "Heavy Cream & Curd", qty: 0.06, unit: "l" }, { name: "Tomato Puree", qty: 0.04, unit: "kg" }],
      },
      {
        id: "itm_chicken_tikka", cat: "cat_starters", name: "Angara Chicken Tikka", slug: "angara-chicken-tikka",
        desc: "Charcoal-smoked chicken morsels basted with aged ghee, black pepper & charred lime.",
        img: "/images/menu/chicken-tikka.jpg", price: 420, cost: 145, veg: 0, spice: "SPICY", prep: 16,
        allergens: "Dairy", ingredients: "Chicken Thigh, Hung Curd, Mustard Oil, Garam Masala, Lime", featured: 1,
        variants: [{ name: "Half (6 pcs)", delta: 0, def: 1 }, { name: "Full (10 pcs)", delta: 210 }],
        addons: [{ name: "Roomali Roti Wrap", price: 60 }, { name: "Garlic Aioli Dip", price: 40 }],
        recipe: [{ name: "Fresh Chicken", qty: 0.25, unit: "kg" }, { name: "Butter", qty: 0.02, unit: "kg" }, { name: "Kashmiri Spice Blend", qty: 0.02, unit: "kg" }],
      },
      {
        id: "itm_hara_bhara", cat: "cat_starters", name: "Hara Bhara Kebab", slug: "hara-bhara-kebab",
        desc: "Crisp spinach, green pea & roasted cashew medallions stuffed with spiced cottage cheese.",
        img: "/images/menu/palak-paneer.jpg", price: 295, cost: 88, veg: 1, spice: "MILD", prep: 12,
        allergens: "Nuts, Dairy", ingredients: "Spinach, Green Peas, Paneer, Cashews, Mint",
        recipe: [{ name: "Baby Spinach", qty: 0.15, unit: "kg" }, { name: "Fresh Paneer", qty: 0.08, unit: "kg" }],
      },
      {
        id: "itm_tandoori_prawns", cat: "cat_starters", name: "Malabar Chilli Prawns", slug: "malabar-chilli-prawns",
        desc: "Tiger prawns tossed with curry leaf oil, crushed Tellicherry pepper & toasted garlic.",
        img: "/images/menu/chilli-paneer.jpg", price: 540, cost: 210, veg: 0, spice: "SPICY", prep: 15,
        allergens: "Shellfish", ingredients: "Tiger Prawns, Garlic, Curry Leaves, Pepper, Butter",
        recipe: [{ name: "Butter", qty: 0.03, unit: "kg" }],
      },

      // Indian Cuisine (5)
      {
        id: "itm_butter_chicken", cat: "cat_indian", name: "Chatkara Butter Chicken", slug: "chatkara-butter-chicken",
        desc: "Our signature 24-hour tomato makhani reduction enveloping smoky tandoori chicken, finished with cultured butter & fenugreek.",
        img: "/images/menu/butter-chicken.jpg", price: 485, cost: 162, veg: 0, spice: "MILD", prep: 18,
        allergens: "Dairy, Nuts", ingredients: "Chicken Tikka, Vine Tomatoes, Butter, Cream, Kasuri Methi, Cashew", featured: 1,
        variants: [{ name: "Regular", delta: 0, def: 1 }, { name: "Family Handi", delta: 290 }],
        addons: [{ name: "Extra Cultured Butter", price: 45 }, { name: "Pair with Garlic Naan", price: 95 }],
        recipe: [{ name: "Fresh Chicken", qty: 0.24, unit: "kg" }, { name: "Tomato Puree", qty: 0.18, unit: "kg" }, { name: "Butter", qty: 0.04, unit: "kg" }, { name: "Heavy Cream & Curd", qty: 0.06, unit: "l" }],
      },
      {
        id: "itm_dum_biryani", cat: "cat_indian", name: "Hyderabadi Chicken Dum Biryani", slug: "hyderabadi-chicken-dum-biryani",
        desc: "Sealed copper-handi layered saffron basmati rice and slow-braised spiced chicken, served with burhani garlic raita.",
        img: "/images/menu/biryani.jpg", price: 460, cost: 150, veg: 0, spice: "MEDIUM", prep: 20,
        allergens: "Dairy", ingredients: "Aged Basmati Rice, Chicken, Saffron, Caramelized Onion, Mint, Raita", featured: 1,
        variants: [{ name: "Single Handi", delta: 0, def: 1 }, { name: "Sharing Pot (Serves 2-3)", delta: 340 }],
        addons: [{ name: "Extra Burhani Raita", price: 50 }, { name: "Boiled Egg (2 pcs)", price: 45 }, { name: "Mirchi Ka Salan", price: 55 }],
        recipe: [{ name: "Basmati Rice", qty: 0.22, unit: "kg" }, { name: "Fresh Chicken", qty: 0.22, unit: "kg" }, { name: "Saffron Strands", qty: 0.5, unit: "g" }],
      },
      {
        id: "itm_veg_biryani", cat: "cat_indian", name: "Subz Saffron Dum Biryani", slug: "subz-saffron-dum-biryani",
        desc: "Garden vegetables, paneer & rose-water saffron basmati sealed with flaky crust & mint yogurt.",
        img: "/images/menu/biryani.jpg", price: 380, cost: 112, veg: 1, spice: "MEDIUM", prep: 18,
        allergens: "Dairy", ingredients: "Basmati Rice, Paneer, Seasonal Vegetables, Saffron, Ghee",
        recipe: [{ name: "Basmati Rice", qty: 0.22, unit: "kg" }, { name: "Fresh Paneer", qty: 0.1, unit: "kg" }],
      },
      {
        id: "itm_kadhai_paneer", cat: "cat_indian", name: "Kadhai Paneer Masala", slug: "kadhai-paneer-masala",
        desc: "Paneer cubes tossed in freshly pounded coriander-pepper masala with charred capsicum & shallots.",
        img: "/images/menu/paneer-tikka.jpg", price: 395, cost: 125, veg: 1, spice: "SPICY", prep: 16,
        allergens: "Dairy", ingredients: "Paneer, Capsicums, Onion, Coriander Seeds, Tomato",
        recipe: [{ name: "Fresh Paneer", qty: 0.2, unit: "kg" }, { name: "Tomato Puree", qty: 0.12, unit: "kg" }],
      },
      {
        id: "itm_rogan_josh", cat: "cat_indian", name: "Kashmiri Lamb Rogan Josh", slug: "kashmiri-lamb-rogan-josh",
        desc: "Braised bone-in lamb infused with ratan jot, fennel, dry ginger & Kashmiri chillies.",
        img: "/images/menu/butter-chicken.jpg", price: 590, cost: 245, veg: 0, spice: "SPICY", prep: 24,
        allergens: "Dairy", ingredients: "Lamb, Kashmiri Chilli, Fennel, Ginger, Curd",
        recipe: [{ name: "Kashmiri Spice Blend", qty: 0.03, unit: "kg" }, { name: "Cooking Ghee", qty: 0.04, unit: "l" }],
      },

      // Main Course (5)
      {
        id: "itm_dal_makhani", cat: "cat_main", name: "24-Hour Dal Makhani", slug: "24-hour-dal-makhani",
        desc: "Whole black urad lentils slow-simmered overnight over glowing embers with white butter and vine tomato.",
        img: "/images/menu/dal-makhani.jpg", price: 345, cost: 92, veg: 1, spice: "MILD", prep: 12,
        allergens: "Dairy", ingredients: "Black Urad Dal, Kidney Beans, White Butter, Cream, Tomato", featured: 1,
        variants: [{ name: "Regular", delta: 0, def: 1 }, { name: "Family Bowl", delta: 220 }],
        addons: [{ name: "Extra White Butter", price: 40 }],
        recipe: [{ name: "Black Urad Dal", qty: 0.14, unit: "kg" }, { name: "Butter", qty: 0.04, unit: "kg" }, { name: "Heavy Cream & Curd", qty: 0.05, unit: "l" }],
      },
      {
        id: "itm_palak_paneer", cat: "cat_main", name: "Lasooni Palak Paneer", slug: "lasooni-palak-paneer",
        desc: "Silky blanched baby spinach puree crowned with seared paneer cubes & crisp roasted garlic chips.",
        img: "/images/menu/palak-paneer.jpg", price: 375, cost: 118, veg: 1, spice: "MILD", prep: 15,
        allergens: "Dairy", ingredients: "Baby Spinach, Paneer, Garlic, Cumin, Cream", featured: 1,
        recipe: [{ name: "Baby Spinach", qty: 0.28, unit: "kg" }, { name: "Fresh Paneer", qty: 0.18, unit: "kg" }, { name: "Heavy Cream & Curd", qty: 0.04, unit: "l" }],
      },
      {
        id: "itm_garlic_naan", cat: "cat_main", name: "Burnt Garlic Butter Naan", slug: "burnt-garlic-butter-naan",
        desc: "Hand-stretched leavened flatbread blistered in clay tandoor, brushed with roasted garlic ghee & cilantro.",
        img: "/images/menu/garlic-naan.jpg", price: 95, cost: 22, veg: 1, spice: "MILD", prep: 6,
        allergens: "Gluten, Dairy", ingredients: "Refined Flour, Roasted Garlic, Butter, Cilantro", featured: 1,
        variants: [{ name: "Single", delta: 0, def: 1 }, { name: "Basket of 3", delta: 170 }],
        recipe: [{ name: "Refined Flour (Maida)", qty: 0.12, unit: "kg" }, { name: "Butter", qty: 0.02, unit: "kg" }],
      },
      {
        id: "itm_lachha_paratha", cat: "cat_main", name: "Truffle Lachha Paratha", slug: "truffle-lachha-paratha",
        desc: "Multi-layered whole-wheat flaky paratha finished with cultured butter & flaky sea salt.",
        img: "/images/menu/garlic-naan.jpg", price: 110, cost: 26, veg: 1, spice: "MILD", prep: 7,
        allergens: "Gluten, Dairy", ingredients: "Whole Wheat Flour, Butter, Sea Salt",
        recipe: [{ name: "Refined Flour (Maida)", qty: 0.11, unit: "kg" }, { name: "Cooking Ghee", qty: 0.02, unit: "l" }],
      },
      {
        id: "itm_jeera_rice", cat: "cat_main", name: "Aged Basmati Jeera Pulao", slug: "aged-basmati-jeera-pulao",
        desc: "Fluffy long-grain basmati tempered with toasted cumin seeds, green cardamom & pure cow ghee.",
        img: "/images/menu/biryani.jpg", price: 220, cost: 48, veg: 1, spice: "MILD", prep: 10,
        allergens: "Dairy", ingredients: "Basmati Rice, Cumin, Ghee, Cardamom",
        recipe: [{ name: "Basmati Rice", qty: 0.18, unit: "kg" }, { name: "Cooking Ghee", qty: 0.015, unit: "l" }],
      },

      // Chinese (4)
      {
        id: "itm_chilli_paneer", cat: "cat_chinese", name: "Wok-Tossed Chilli Paneer", slug: "wok-tossed-chilli-paneer",
        desc: "Crisp cottage cheese tossed on roaring wok flame with charred peppers, garlic soy glaze & toasted sesame.",
        img: "/images/menu/chilli-paneer.jpg", price: 340, cost: 108, veg: 1, spice: "SPICY", prep: 14,
        allergens: "Soy, Dairy, Gluten, Sesame", ingredients: "Paneer, Bell Peppers, Soy Sauce, Spring Onion, Sesame", featured: 1,
        variants: [{ name: "Dry Starter", delta: 0, def: 1 }, { name: "Gravy Style", delta: 20 }],
        addons: [{ name: "Extra Chilli Oil", price: 30 }],
        recipe: [{ name: "Fresh Paneer", qty: 0.18, unit: "kg" }, { name: "Bell Peppers", qty: 0.12, unit: "kg" }, { name: "Soy Chilli Sauce", qty: 0.04, unit: "l" }],
      },
      {
        id: "itm_hakka_noodles", cat: "cat_chinese", name: "Smoky Veg Hakka Noodles", slug: "smoky-veg-hakka-noodles",
        desc: "Wok-seared artisanal noodles with julienned cabbage, carrots, peppers & roasted sesame oil.",
        img: "/images/menu/hakka-noodles.jpg", price: 285, cost: 74, veg: 1, spice: "MEDIUM", prep: 12,
        allergens: "Gluten, Soy, Sesame", ingredients: "Hakka Noodles, Bell Peppers, Cabbage, Spring Onion, Soy",
        variants: [{ name: "Classic Veg", delta: 0, def: 1 }, { name: "Add Paneer", delta: 65 }, { name: "Add Chicken", delta: 85 }],
        recipe: [{ name: "Hakka Noodles", qty: 0.2, unit: "kg" }, { name: "Bell Peppers", qty: 0.08, unit: "kg" }, { name: "Soy Chilli Sauce", qty: 0.03, unit: "l" }],
      },
      {
        id: "itm_schezwan_rice", cat: "cat_chinese", name: "Fiery Schezwan Fried Rice", slug: "fiery-schezwan-fried-rice",
        desc: "Jasmine & basmati blend wok-fried with house Sichuan chilli-garlic paste and crisp scallions.",
        img: "/images/menu/hakka-noodles.jpg", price: 295, cost: 79, veg: 1, spice: "EXTRA_SPICY", prep: 12,
        allergens: "Soy", ingredients: "Basmati Rice, Schezwan Pepper, Garlic, Bell Peppers",
        recipe: [{ name: "Basmati Rice", qty: 0.18, unit: "kg" }, { name: "Soy Chilli Sauce", qty: 0.04, unit: "l" }],
      },
      {
        id: "itm_veg_manchurian", cat: "cat_chinese", name: "Crispy Veg Manchurian", slug: "crispy-veg-manchurian",
        desc: "Hand-rolled vegetable dumplings glazed in dark garlic-ginger soy reduction.",
        img: "/images/menu/chilli-paneer.jpg", price: 310, cost: 82, veg: 1, spice: "MEDIUM", prep: 14,
        allergens: "Gluten, Soy", ingredients: "Cabbage, Carrot, Garlic, Ginger, Soy Sauce",
        recipe: [{ name: "Soy Chilli Sauce", qty: 0.04, unit: "l" }],
      },

      // Fast Food (3)
      {
        id: "itm_tandoori_burger", cat: "cat_fastfood", name: "Tandoori Paneer Brioche Burger", slug: "tandoori-paneer-brioche-burger",
        desc: "Crispy spiced paneer patty on toasted brioche with mint aioli, pickled onions & masala fries.",
        img: "/images/menu/paneer-tikka.jpg", price: 275, cost: 88, veg: 1, spice: "MEDIUM", prep: 12,
        allergens: "Gluten, Dairy", ingredients: "Brioche Bun, Paneer Patty, Mint Aioli, Lettuce, Fries",
        addons: [{ name: "Aged Cheddar Slice", price: 45 }, { name: "Peri Peri Fries Upgrade", price: 50 }],
        recipe: [{ name: "Fresh Paneer", qty: 0.12, unit: "kg" }],
      },
      {
        id: "itm_kathi_roll", cat: "cat_fastfood", name: "Old Delhi Chicken Kathi Roll", slug: "old-delhi-chicken-kathi-roll",
        desc: "Flaky egg-washed paratha rolled with smoky chicken tikka, green chutney & crunchy onion laccha.",
        img: "/images/menu/chicken-tikka.jpg", price: 265, cost: 85, veg: 0, spice: "MEDIUM", prep: 10,
        allergens: "Gluten, Egg, Dairy", ingredients: "Chicken Tikka, Paratha, Egg, Mint Chutney, Onions",
        recipe: [{ name: "Fresh Chicken", qty: 0.14, unit: "kg" }, { name: "Refined Flour (Maida)", qty: 0.1, unit: "kg" }],
      },
      {
        id: "itm_masala_fries", cat: "cat_fastfood", name: "Chatkara Masala Loaded Fries", slug: "chatkara-masala-loaded-fries",
        desc: "Twice-cooked skin-on fries dusted with tangy chaat masala, makhani cheese drizzle & scallions.",
        img: "/images/menu/samosa-chaat.jpg", price: 195, cost: 49, veg: 1, spice: "MILD", prep: 8,
        allergens: "Dairy", ingredients: "Potatoes, Chaat Masala, Cheese Sauce, Scallions",
        recipe: [{ name: "Butter", qty: 0.02, unit: "kg" }],
      },

      // Beverages (4)
      {
        id: "itm_mango_lassi", cat: "cat_beverages", name: "Alphonso Saffron Mango Lassi", slug: "alphonso-saffron-mango-lassi",
        desc: "Chilled Ratnagiri Alphonso mango whipped with silky farm curd, Kashmir saffron & crushed pistachios.",
        img: "/images/menu/mango-lassi.jpg", price: 185, cost: 52, veg: 1, spice: "MILD", prep: 5,
        allergens: "Dairy, Nuts", ingredients: "Alphonso Mango Pulp, Curd, Saffron, Pistachio, Cardamom", featured: 1,
        recipe: [{ name: "Alphonso Mango Pulp", qty: 0.14, unit: "l" }, { name: "Heavy Cream & Curd", qty: 0.15, unit: "l" }],
      },
      {
        id: "itm_masala_chai", cat: "cat_beverages", name: "Kulhad Spiced Masala Chai", slug: "kulhad-spiced-masala-chai",
        desc: "Assam CTC brewed slowly with crushed ginger, green cardamom, star anise & cinnamon, poured into earthy clay kulhads.",
        img: "/images/menu/masala-chai.jpg", price: 110, cost: 22, veg: 1, spice: "MILD", prep: 6,
        allergens: "Dairy", ingredients: "Assam Tea Leaves, Milk, Ginger, Cardamom, Cinnamon", featured: 1,
        variants: [{ name: "Single Kulhad", delta: 0, def: 1 }, { name: "Pot for Two", delta: 90 }],
        recipe: [{ name: "Assam Tea Leaves", qty: 0.015, unit: "kg" }, { name: "Whole Milk", qty: 0.16, unit: "l" }],
      },
      {
        id: "itm_rose_cooler", cat: "cat_beverages", name: "Rose & Kokum Fizz", slug: "rose-kokum-fizz",
        desc: "Coastal kokum reduction shaken with damask rose cordial, black salt & crisp soda.",
        img: "/images/menu/mango-lassi.jpg", price: 160, cost: 32, veg: 1, spice: "MILD", prep: 4,
        allergens: "None", ingredients: "Kokum, Rose Syrup, Lime, Sparkling Water",
        recipe: [],
      },
      {
        id: "itm_cold_coffee", cat: "cat_beverages", name: "Chikmagalur Cold Coffee", slug: "chikmagalur-cold-coffee",
        desc: "Estate espresso blended with chilled milk, dark jaggery caramel & cardamom dust.",
        img: "/images/menu/masala-chai.jpg", price: 195, cost: 45, veg: 1, spice: "MILD", prep: 5,
        allergens: "Dairy", ingredients: "Espresso, Milk, Jaggery Caramel",
        recipe: [{ name: "Whole Milk", qty: 0.2, unit: "l" }],
      },

      // Desserts (3)
      {
        id: "itm_gulab_jamun", cat: "cat_desserts", name: "Warm Saffron Gulab Jamun", slug: "warm-saffron-gulab-jamun",
        desc: "Khoya dumplings steeped in rose-cardamom saffron syrup, garnished with toasted pistachios.",
        img: "/images/hero-chatkara.jpg", price: 215, cost: 58, veg: 1, spice: "MILD", prep: 6,
        allergens: "Dairy, Gluten, Nuts", ingredients: "Khoya, Saffron Syrup, Rose Water, Pistachio",
        addons: [{ name: "Add Vanilla Bean Ice Cream", price: 65 }],
        recipe: [{ name: "Saffron Strands", qty: 0.2, unit: "g" }, { name: "Whole Milk", qty: 0.12, unit: "l" }],
      },
      {
        id: "itm_rasmalai", cat: "cat_desserts", name: "Pistachio Malai Rasmalai", slug: "pistachio-malai-rasmalai",
        desc: "Delicate poached chenna discs resting in chilled reduced saffron milk with rose petals.",
        img: "/images/menu/mango-lassi.jpg", price: 235, cost: 68, veg: 1, spice: "MILD", prep: 5,
        allergens: "Dairy, Nuts", ingredients: "Chenna, Saffron Milk, Pistachio, Cardamom",
        recipe: [{ name: "Whole Milk", qty: 0.2, unit: "l" }, { name: "Saffron Strands", qty: 0.3, unit: "g" }],
      },
      {
        id: "itm_kulfi", cat: "cat_desserts", name: "Old Delhi Matka Kulfi", slug: "old-delhi-matka-kulfi",
        desc: "Dense caramelized milk kulfi infused with cardamom & falooda sev in clay matka.",
        img: "/images/menu/masala-chai.jpg", price: 225, cost: 62, veg: 1, spice: "MILD", prep: 4,
        allergens: "Dairy, Nuts", ingredients: "Reduced Milk, Cardamom, Pistachio, Almonds",
        recipe: [{ name: "Whole Milk", qty: 0.18, unit: "l" }],
      },
    ];

    const insertItem = db.prepare(`
      INSERT INTO menu_items (id, restaurant_id, category_id, name, slug, description, image_url, base_price, cost_price, is_veg, spice_level, prep_time_min, allergens, ingredients_info, is_featured, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertVariant = db.prepare(`
      INSERT INTO menu_variants (id, menu_item_id, name, price_delta, is_default, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertAddon = db.prepare(`
      INSERT INTO menu_addons (id, menu_item_id, name, price, is_available)
      VALUES (?, ?, ?, ?, 1)
    `);
    const insertRecipe = db.prepare(`
      INSERT OR IGNORE INTO recipes (id, restaurant_id, menu_item_id, ingredient_name, quantity_per_unit, unit)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    menuSeed.forEach((m, idx) => {
      insertItem.run(
        m.id, restChatkara, m.cat, m.name, m.slug, m.desc, m.img, m.price, m.cost,
        m.veg, m.spice, m.prep, m.allergens, m.ingredients, m.featured ?? 0, idx + 1
      );
      m.variants?.forEach((v, vi) => {
        insertVariant.run(generateId("var"), m.id, v.name, v.delta, v.def ?? 0, vi);
      });
      m.addons?.forEach((a) => {
        insertAddon.run(generateId("add"), m.id, a.name, a.price);
      });
      m.recipe?.forEach((r) => {
        insertRecipe.run(generateId("rcp"), restChatkara, m.id, r.name, r.qty, r.unit);
      });
    });

    // Tenant 2 isolated items
    insertItem.run("itm_spice_1", restSpice, "cat_spice_main", "Malabar Fish Curry", "malabar-fish-curry", "Isolated tenant item.", "/images/menu/butter-chicken.jpg", 490, 175, 0, "SPICY", 18, "Fish", "Kingfish, Coconut Milk, Kokum", 1, 1);
    insertItem.run("itm_spice_2", restSpice, "cat_spice_main", "Appam & Veg Stew", "appam-veg-stew", "Isolated tenant item.", "/images/menu/garlic-naan.jpg", 310, 90, 1, "MILD", 14, "None", "Rice Flour, Coconut", 1, 2);

    // 9. Suppliers & Ingredients (with 3 intentional low-stock items for alerts!)
    const insertSupplier = db.prepare(`
      INSERT INTO suppliers (id, restaurant_id, name, contact_person, phone, email, address, category)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertSupplier.run("sup_1", restChatkara, "Sahyadri Fresh Dairy", "Ramesh Patil", "+91 98211 40001", "orders@sahyadridairy.in", "Navi Mumbai APMC", "Dairy");
    insertSupplier.run("sup_2", restChatkara, "Deccan Poultry & Meats", "Imtiyaz Khan", "+91 98211 40002", "supply@deccanmeats.in", "Crawford Market, Mumbai", "Poultry");
    insertSupplier.run("sup_3", restChatkara, "Malabar Spice House", "Kavita Menon", "+91 98211 40003", "hello@malabarspices.in", "Vashi Spice Yard", "Spices");
    insertSupplier.run("sup_4", restChatkara, "Konkan Harvest Farms", "Suresh Gawde", "+91 98211 40004", "farm@konkanharvest.in", "Thane West", "Produce");
    insertSupplier.run("sup_5", restChatkara, "Orient Pantry Imports", "Li Wei / Raj Shah", "+91 98211 40005", "sales@orientpantry.in", "Lower Parel", "Dry Goods");

    const ingredientsData = [
      { name: "Fresh Paneer", sku: "ING-001", unit: "kg", stock: 4.5, min: 8.0, cost: 410, sup: "sup_1" }, // LOW STOCK
      { name: "Fresh Chicken", sku: "ING-002", unit: "kg", stock: 18.0, min: 10.0, cost: 280, sup: "sup_2" },
      { name: "Basmati Rice", sku: "ING-003", unit: "kg", stock: 42.0, min: 15.0, cost: 118, sup: "sup_4" },
      { name: "Heavy Cream & Curd", sku: "ING-004", unit: "l", stock: 6.2, min: 10.0, cost: 210, sup: "sup_1" }, // LOW STOCK
      { name: "Butter", sku: "ING-005", unit: "kg", stock: 12.5, min: 5.0, cost: 520, sup: "sup_1" },
      { name: "Tomato Puree", sku: "ING-006", unit: "kg", stock: 22.0, min: 8.0, cost: 95, sup: "sup_4" },
      { name: "Black Urad Dal", sku: "ING-007", unit: "kg", stock: 16.0, min: 6.0, cost: 155, sup: "sup_4" },
      { name: "Baby Spinach", sku: "ING-008", unit: "kg", stock: 7.5, min: 4.0, cost: 85, sup: "sup_4" },
      { name: "Refined Flour (Maida)", sku: "ING-009", unit: "kg", stock: 34.0, min: 12.0, cost: 48, sup: "sup_5" },
      { name: "Kashmiri Spice Blend", sku: "ING-010", unit: "kg", stock: 3.4, min: 2.0, cost: 680, sup: "sup_3" },
      { name: "Saffron Strands", sku: "ING-011", unit: "g", stock: 14.0, min: 20.0, cost: 295, sup: "sup_3" }, // LOW STOCK
      { name: "Cooking Ghee", sku: "ING-012", unit: "l", stock: 11.0, min: 5.0, cost: 640, sup: "sup_1" },
      { name: "Bell Peppers", sku: "ING-013", unit: "kg", stock: 9.0, min: 4.0, cost: 110, sup: "sup_4" },
      { name: "Hakka Noodles", sku: "ING-014", unit: "kg", stock: 14.0, min: 6.0, cost: 140, sup: "sup_5" },
      { name: "Soy Chilli Sauce", sku: "ING-015", unit: "l", stock: 8.5, min: 3.0, cost: 185, sup: "sup_5" },
      { name: "Alphonso Mango Pulp", sku: "ING-016", unit: "l", stock: 9.0, min: 5.0, cost: 310, sup: "sup_4" },
      { name: "Assam Tea Leaves", sku: "ING-017", unit: "kg", stock: 5.2, min: 2.0, cost: 460, sup: "sup_3" },
      { name: "Whole Milk", sku: "ING-018", unit: "l", stock: 26.0, min: 12.0, cost: 64, sup: "sup_1" },
    ];

    const insertIng = db.prepare(`
      INSERT INTO ingredients (id, restaurant_id, branch_id, supplier_id, name, sku, unit, current_stock, min_stock, unit_cost, last_restocked_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertInvTxn = db.prepare(`
      INSERT INTO inventory_transactions (id, restaurant_id, branch_id, ingredient_id, txn_type, quantity_change, previous_stock, new_stock, unit_cost, total_cost, notes, created_by, created_at)
      VALUES (?, ?, ?, ?, 'PURCHASE', ?, 0, ?, ?, ?, 'Opening seeded stock', ?, ?)
    `);

    for (const branch of [brBandra, brBlr]) {
      ingredientsData.forEach((ing, i) => {
        const id = `ing_${branch}_${i + 1}`;
        const qty = branch === brBandra ? ing.stock : roundMoney(ing.stock * 1.15);
        insertIng.run(id, restChatkara, branch, ing.sup, ing.name, ing.sku, ing.unit, qty, ing.min, ing.cost, isoDaysAgo(2, 9, 0));
        insertInvTxn.run(generateId("itx"), restChatkara, branch, id, qty, qty, ing.cost, roundMoney(qty * ing.cost), uOwner, isoDaysAgo(2, 9, 0));
      });
    }

    // 10. Customers & Loyalty Accounts
    const customersSeed = [
      { id: "cus_1", name: "Priya Sharma", phone: "+91 98201 55101", email: "priya.sharma@example.com", addr: "Pali Hill, Bandra West", tags: ["VIP", "Vegetarian"], pts: 1450, life: 2240 },
      { id: "cus_2", name: "Arjun Malhotra", phone: "+91 98201 55102", email: "arjun.m@example.com", addr: "Carter Road, Bandra", tags: ["Frequent", "Corporate"], pts: 620, life: 1180 },
      { id: "cus_3", name: "Sneha Iyer", phone: "+91 98201 55103", email: "sneha.iyer@example.com", addr: "Khar West, Mumbai", tags: ["Delivery Regular"], pts: 380, life: 540 },
      { id: "cus_4", name: "Kabir Verma", phone: "+91 98201 55104", email: "kabir.v@example.com", addr: "Juhu Tara Road", tags: ["Weekend Diner"], pts: 190, life: 340 },
      { id: "cus_5", name: "Neha Kulkarni", phone: "+91 98201 55105", email: "neha.k@example.com", addr: "Santacruz West", tags: ["Family"], pts: 860, life: 920 },
      { id: "cus_6", name: "Siddharth Rao", phone: "+91 98201 55106", email: "sid.rao@example.com", addr: "Indiranagar 100ft Rd", tags: ["VIP"], pts: 1120, life: 2050 },
      { id: "cus_7", name: "Aditi Joshi", phone: "+91 98201 55107", email: "aditi.j@example.com", addr: "Bandra Reclamation", tags: ["Takeaway"], pts: 120, life: 180 },
      { id: "cus_8", name: "Devansh Patel", phone: "+91 98201 55108", email: "dev.p@example.com", addr: "Worli Sea Face", tags: ["Group Dining"], pts: 430, life: 610 },
      { id: "cus_9", name: "Riya Banerjee", phone: "+91 98201 55109", email: "riya.b@example.com", addr: "Koramangala 3rd Block", tags: ["New"], pts: 75, life: 75 },
      { id: "cus_10", name: "Manav Kapoor", phone: "+91 98201 55110", email: "manav.k@example.com", addr: "Bandra East BKC", tags: ["Corporate"], pts: 520, life: 890 },
    ];
    const insertCus = db.prepare(`
      INSERT INTO customers (id, restaurant_id, name, phone, email, address, tags_json, total_orders, total_spent, last_visit_at, is_demo)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 1)
    `);
    const insertLoy = db.prepare(`
      INSERT INTO loyalty_accounts (id, restaurant_id, customer_id, points_balance, lifetime_points, tier)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertLoyTxn = db.prepare(`
      INSERT INTO loyalty_transactions (id, restaurant_id, loyalty_account_id, txn_type, points, description, created_at)
      VALUES (?, ?, ?, 'BONUS', ?, 'Historical loyalty balance migrated', ?)
    `);
    for (const c of customersSeed) {
      insertCus.run(c.id, restChatkara, c.name, c.phone, c.email, c.addr, JSON.stringify(c.tags), isoDaysAgo(2, 20, 0));
      const lid = `loy_${c.id}`;
      insertLoy.run(lid, restChatkara, c.id, c.pts, c.life, calculateLoyaltyTier(c.life));
      insertLoyTxn.run(generateId("ltx"), restChatkara, lid, c.pts, isoDaysAgo(14, 10, 0));
    }

    // 11. Generate 68 Realistic Historical + Live Orders across 30 days
    const insertOrder = db.prepare(`
      INSERT INTO orders (
        id, order_number, tracking_token, restaurant_id, branch_id, table_id, customer_id,
        customer_name, customer_phone, delivery_address, order_type, status, priority,
        subtotal, discount_amount, tax_rate_percent, tax_amount, service_charge, packaging_fee, delivery_fee, total_amount, cogs_amount,
        payment_method, payment_status, inventory_deducted, loyalty_awarded, source, is_demo,
        accepted_at, preparing_at, ready_at, completed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)
    `);
    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (id, order_id, menu_item_id, item_name, quantity, unit_price, unit_cost, line_total, instructions, prep_status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertOrderEvent = db.prepare(`
      INSERT INTO order_events (id, order_id, restaurant_id, event_type, message, actor_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertPayment = db.prepare(`
      INSERT INTO payments (id, restaurant_id, branch_id, order_id, amount, method, status, is_demo_payment, gateway, gateway_payment_id, receipt_number, collected_by, paid_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTxn = db.prepare(`
      INSERT INTO transactions (id, restaurant_id, branch_id, payment_id, order_id, txn_type, amount, method, reference_no, description, is_demo, created_at)
      VALUES (?, ?, ?, ?, ?, 'SALE', ?, ?, ?, ?, 1, ?)
    `);
    const insertDelivery = db.prepare(`
      INSERT INTO deliveries (id, restaurant_id, branch_id, order_id, driver_id, status, address, contact_phone, delivery_fee, assigned_at, picked_up_at, delivered_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const methods: ("UPI" | "CARD" | "CASH" | "RAZORPAY_DEMO" | "PAY_AT_COUNTER")[] = [
      "UPI", "UPI", "CARD", "RAZORPAY_DEMO", "CASH",
    ];
    const orderTypes: ("DINE_IN" | "TAKEAWAY" | "DELIVERY")[] = [
      "DINE_IN", "DINE_IN", "DINE_IN", "TAKEAWAY", "DELIVERY",
    ];
    const customerStats = new Map<string, { orders: number; spent: number; last: string }>();

    // Deterministic pseudo-random helper for consistent rich analytics charts
    let seedRand = 4219;
    const rand = () => {
      seedRand = (seedRand * 16807) % 2147483647;
      return (seedRand - 1) / 2147483646;
    };

    const historicalOrders: { id: string; cusId: string; cusName: string; branch: string; type: string }[] = [];

    for (let i = 0; i < 60; i++) {
      const daysAgo = i < 8 ? 0 : Math.min(29, Math.floor((i - 8) / 2) + 1);
      const peakHours = [12, 13, 14, 18, 19, 20, 20, 21, 21, 22];
      let createdAt: string;
      let acceptedAt: string;
      let preparingAt: string;
      let readyAt: string;
      let completedAt: string;
      if (daysAgo === 0) {
        const istOffsetMs = 5.5 * 60 * 60 * 1000;
        const istYmd = new Date(now.getTime() + istOffsetMs).toISOString().slice(0, 10);
        const istStartMs = new Date(`${istYmd}T00:05:00.000+05:30`).getTime();
        const minsAgo = 40 + i * 24 + Math.floor(rand() * 10);
        const tsMs = Math.max(istStartMs + i * 60_000, now.getTime() - minsAgo * 60_000);
        createdAt = new Date(tsMs).toISOString();
        acceptedAt = new Date(Math.min(now.getTime() - 25 * 60_000, tsMs + 4 * 60_000)).toISOString();
        preparingAt = new Date(Math.min(now.getTime() - 18 * 60_000, tsMs + 10 * 60_000)).toISOString();
        readyAt = new Date(Math.min(now.getTime() - 12 * 60_000, tsMs + 18 * 60_000)).toISOString();
        completedAt = new Date(Math.min(now.getTime() - 5 * 60_000, tsMs + 24 * 60_000)).toISOString();
      } else {
        const hr = peakHours[Math.floor(rand() * peakHours.length)];
        const min = Math.floor(rand() * 55);
        createdAt = isoDaysAgo(daysAgo, hr, min);
        acceptedAt = isoDaysAgo(daysAgo, hr, Math.min(59, min + 5));
        preparingAt = isoDaysAgo(daysAgo, hr, Math.min(59, min + 14));
        readyAt = isoDaysAgo(daysAgo, hr, Math.min(59, min + 18));
        completedAt = isoDaysAgo(daysAgo, hr, Math.min(59, min + 24));
      }

      const branch = i % 3 === 2 ? brBlr : brBandra;
      const oType = orderTypes[i % orderTypes.length];
      const cus = customersSeed[i % customersSeed.length];
      const tableNum = String((i % (branch === brBandra ? 10 : 6)) + 1).padStart(2, "0");
      const tableId = oType === "DINE_IN" ? (branch === brBandra ? `tbl_bandra_${tableNum}` : `tbl_blr_${tableNum}`) : null;
      const method = methods[Math.floor(rand() * methods.length)];
      const isCancelled = i === 17 || i === 33 || i === 49;

      const pickCount = 2 + Math.floor(rand() * 3);
      let subtotal = 0;
      let cogs = 0;
      const chosen: { item: SeedItem; qty: number }[] = [];
      for (let k = 0; k < pickCount; k++) {
        // Weight popular items higher so AI Insights finds genuine stars & slow movers
        const popularIdx = k === 0 ? Math.floor(rand() * 8) : Math.floor(rand() * menuSeed.length);
        const item = menuSeed[popularIdx];
        const qty = 1 + (rand() > 0.72 ? 1 : 0);
        chosen.push({ item, qty });
        subtotal += item.price * qty;
        cogs += item.cost * qty;
      }
      subtotal = roundMoney(subtotal);
      cogs = roundMoney(cogs);
      const discount = i % 7 === 0 ? roundMoney(subtotal * 0.1) : 0;
      const taxable = subtotal - discount;
      const tax = roundMoney(taxable * 0.05);
      const svc = oType === "DINE_IN" ? roundMoney(taxable * 0.025) : 0;
      const pkg = oType === "DINE_IN" ? 0 : 25;
      const delFee = oType === "DELIVERY" && taxable < 799 ? 49 : 0;
      const total = roundMoney(taxable + tax + svc + pkg + delFee);

      const oid = `ord_hist_${i + 1}`;
      const orderNum = `CHK-H${String(1001 + i)}`;
      const trackTok = `trk_hist_${i + 1}_${orderNum.toLowerCase()}`;
      const status = isCancelled ? "CANCELLED" : "COMPLETED";
      const payStatus = isCancelled ? "REFUNDED" : "PAID";

      insertOrder.run(
        oid, orderNum, trackTok, restChatkara, branch, tableId, cus.id,
        cus.name, cus.phone, oType === "DELIVERY" ? cus.addr : null, oType, status, "NORMAL",
        subtotal, discount, 5.0, tax, svc, pkg, delFee, total, cogs,
        method, payStatus, isCancelled ? 0 : 1, isCancelled ? 0 : 1,
        oType === "DINE_IN" ? "QR_MENU" : oType === "TAKEAWAY" ? "WEB_MENU" : "WEB_MENU",
        acceptedAt, preparingAt, readyAt, completedAt,
        createdAt, createdAt
      );

      for (const ch of chosen) {
        insertOrderItem.run(
          generateId("oi"), oid, ch.item.id, ch.item.name, ch.qty, ch.item.price, ch.item.cost,
          roundMoney(ch.item.price * ch.qty), null, "READY", createdAt
        );
      }

      insertOrderEvent.run(generateId("oe"), oid, restChatkara, "ORDER_PLACED", `Order ${orderNum} placed via ${oType}.`, cus.name, createdAt);
      if (!isCancelled) {
        insertOrderEvent.run(generateId("oe"), oid, restChatkara, "COMPLETED", `Order served & settled (${method}).`, "System", createdAt);
      }

      const pid = `pay_hist_${i + 1}`;
      const recNo = `RCP-${202600 + i}`;
      insertPayment.run(
        pid, restChatkara, branch, oid, total, method, payStatus,
        method === "RAZORPAY_DEMO" ? 1 : 0,
        method === "RAZORPAY_DEMO" ? "RAZORPAY_DEMO" : method,
        method === "RAZORPAY_DEMO" ? `demo_pay_${10000 + i}` : `ref_${10000 + i}`,
        recNo, uCashier, isCancelled ? null : createdAt, createdAt
      );
      if (!isCancelled) {
        insertTxn.run(generateId("txn"), restChatkara, branch, pid, oid, total, method, recNo, `Sale for ${orderNum}`, createdAt);
        const st = customerStats.get(cus.id) ?? { orders: 0, spent: 0, last: createdAt };
        st.orders += 1;
        st.spent = roundMoney(st.spent + total);
        if (createdAt > st.last) st.last = createdAt;
        customerStats.set(cus.id, st);
        historicalOrders.push({ id: oid, cusId: cus.id, cusName: cus.name, branch, type: oType });
      }
      if (oType === "DELIVERY") {
        insertDelivery.run(
          generateId("del"), restChatkara, branch, oid,
          i % 2 === 0 ? uDelivery1 : uDelivery2,
          isCancelled ? "FAILED" : "DELIVERED",
          cus.addr, cus.phone, delFee, createdAt, createdAt, isCancelled ? null : createdAt, createdAt
        );
      }
    }

    // Update customer totals from real historical orders
    const updCus = db.prepare(`UPDATE customers SET total_orders = ?, total_spent = ?, last_visit_at = ? WHERE id = ?`);
    customerStats.forEach((st, cid) => updCus.run(st.orders, st.spent, st.last, cid));

    // 12. Live Active Orders (So KDS, POS, Floor Plan & Delivery are alive right away!)
    const liveOrders = [
      {
        id: "ord_live_1", num: "CHK-LIVE-01", tok: "trk-live-t03", br: brBandra, tbl: "tbl_bandra_03",
        cus: customersSeed[0], type: "DINE_IN" as const, status: "NEW" as const, prio: "HIGH" as const,
        payMethod: "PAY_AT_COUNTER" as const, payStatus: "PENDING" as const, minsAgo: 4,
        items: [
          { item: menuSeed[0], qty: 1, note: "Extra charred please" },
          { item: menuSeed[5], qty: 1, note: "Mild spice" },
          { item: menuSeed[12], qty: 2, note: "Brush generously with garlic ghee" },
        ],
      },
      {
        id: "ord_live_2", num: "CHK-LIVE-02", tok: "trk-live-t04", br: brBandra, tbl: "tbl_bandra_04",
        cus: customersSeed[1], type: "DINE_IN" as const, status: "PREPARING" as const, prio: "URGENT" as const,
        payMethod: "PAY_AT_COUNTER" as const, payStatus: "PENDING" as const, minsAgo: 21, // Delayed alert!
        items: [
          { item: menuSeed[6], qty: 1, note: "Less oil, extra raita" },
          { item: menuSeed[10], qty: 1, note: null },
          { item: menuSeed[22], qty: 2, note: "Chilled" },
        ],
      },
      {
        id: "ord_live_3", num: "CHK-LIVE-03", tok: "trk-live-t06", br: brBandra, tbl: "tbl_bandra_06",
        cus: customersSeed[4], type: "DINE_IN" as const, status: "READY" as const, prio: "NORMAL" as const,
        payMethod: "PAY_AT_COUNTER" as const, payStatus: "PENDING" as const, minsAgo: 15,
        items: [
          { item: menuSeed[15], qty: 1, note: "Extra crispy" },
          { item: menuSeed[16], qty: 1, note: "No cabbage" },
        ],
      },
      {
        id: "ord_live_4", num: "CHK-LIVE-04", tok: "trk-live-takeaway", br: brBandra, tbl: null,
        cus: customersSeed[6], type: "TAKEAWAY" as const, status: "ACCEPTED" as const, prio: "NORMAL" as const,
        payMethod: "RAZORPAY_DEMO" as const, payStatus: "PAID" as const, minsAgo: 7,
        items: [
          { item: menuSeed[1], qty: 2, note: "Pack chutneys separately" },
          { item: menuSeed[23], qty: 2, note: null },
        ],
      },
      {
        id: "ord_live_5", num: "CHK-LIVE-05", tok: "trk-live-del1", br: brBandra, tbl: null,
        cus: customersSeed[2], type: "DELIVERY" as const, status: "OUT_FOR_DELIVERY" as const, prio: "NORMAL" as const,
        payMethod: "UPI" as const, payStatus: "PAID" as const, minsAgo: 28,
        items: [
          { item: menuSeed[5], qty: 1, note: "Ring doorbell twice" },
          { item: menuSeed[12], qty: 3, note: null },
          { item: menuSeed[26], qty: 1, note: null },
        ],
      },
      {
        id: "ord_live_6", num: "CHK-LIVE-06", tok: "trk-live-del2", br: brBandra, tbl: null,
        cus: customersSeed[3], type: "DELIVERY" as const, status: "READY" as const, prio: "HIGH" as const,
        payMethod: "RAZORPAY_DEMO" as const, payStatus: "PAID" as const, minsAgo: 12,
        items: [
          { item: menuSeed[2], qty: 1, note: null },
          { item: menuSeed[6], qty: 1, note: "Extra salan" },
        ],
      },
    ];

    for (const lo of liveOrders) {
      const createdAt = new Date(now.getTime() - lo.minsAgo * 60000).toISOString();
      const subtotal = roundMoney(lo.items.reduce((s, x) => s + x.item.price * x.qty, 0));
      const cogs = roundMoney(lo.items.reduce((s, x) => s + x.item.cost * x.qty, 0));
      const tax = roundMoney(subtotal * 0.05);
      const svc = lo.type === "DINE_IN" ? roundMoney(subtotal * 0.025) : 0;
      const pkg = lo.type === "DINE_IN" ? 0 : 25;
      const delFee = lo.type === "DELIVERY" && subtotal < 799 ? 49 : 0;
      const total = roundMoney(subtotal + tax + svc + pkg + delFee);

      insertOrder.run(
        lo.id, lo.num, lo.tok, restChatkara, lo.br, lo.tbl, lo.cus.id,
        lo.cus.name, lo.cus.phone, lo.type === "DELIVERY" ? lo.cus.addr : null, lo.type, lo.status, lo.prio,
        subtotal, 0, 5.0, tax, svc, pkg, delFee, total, cogs,
        lo.payMethod, lo.payStatus, 0, 0, lo.tbl ? "QR_MENU" : "WEB_MENU",
        lo.status !== "NEW" ? createdAt : null,
        lo.status === "PREPARING" || lo.status === "READY" || lo.status === "OUT_FOR_DELIVERY" ? createdAt : null,
        lo.status === "READY" || lo.status === "OUT_FOR_DELIVERY" ? createdAt : null,
        null, createdAt, createdAt
      );
      for (const li of lo.items) {
        insertOrderItem.run(
          generateId("oi"), lo.id, li.item.id, li.item.name, li.qty, li.item.price, li.item.cost,
          roundMoney(li.item.price * li.qty), li.note,
          lo.status === "READY" || lo.status === "OUT_FOR_DELIVERY" ? "READY" : lo.status === "PREPARING" ? "PREPARING" : "PENDING",
          createdAt
        );
      }
      insertOrderEvent.run(generateId("oe"), lo.id, restChatkara, "ORDER_PLACED", `Order ${lo.num} received (${lo.type}).`, lo.cus.name, createdAt);
      const pid = `pay_${lo.id}`;
      insertPayment.run(
        pid, restChatkara, lo.br, lo.id, total, lo.payMethod, lo.payStatus,
        lo.payMethod === "RAZORPAY_DEMO" ? 1 : 0,
        lo.payMethod, lo.payStatus === "PAID" ? `demo_${lo.num}` : null,
        lo.payStatus === "PAID" ? `RCP-${lo.num}` : null,
        lo.payStatus === "PAID" ? uCashier : null,
        lo.payStatus === "PAID" ? createdAt : null,
        createdAt
      );
      if (lo.payStatus === "PAID") {
        insertTxn.run(generateId("txn"), restChatkara, lo.br, pid, lo.id, total, lo.payMethod, `RCP-${lo.num}`, `Live paid order ${lo.num}`, createdAt);
      }
      if (lo.type === "DELIVERY") {
        insertDelivery.run(
          generateId("del"), restChatkara, lo.br, lo.id,
          lo.status === "OUT_FOR_DELIVERY" ? uDelivery1 : uDelivery2,
          lo.status === "OUT_FOR_DELIVERY" ? "OUT_FOR_DELIVERY" : "ASSIGNED",
          lo.cus.addr, lo.cus.phone, delFee, createdAt,
          lo.status === "OUT_FOR_DELIVERY" ? createdAt : null, null, createdAt
        );
      }
    }

    // Tenant 2 isolated order
    insertOrder.run(
      "ord_spice_1", "SPR-0001", "trk-spice-0001", restSpice, brSpice, "tbl_spice_01", null,
      "Raghav Menon", "+91 99000 11223", null, "DINE_IN", "COMPLETED", "NORMAL",
      800, 0, 5.0, 40, 0, 0, 0, 840, 265,
      "UPI", "PAID", 0, 0, "QR_MENU", isoDaysAgo(1, 19, 30), isoDaysAgo(1, 19, 35),
      isoDaysAgo(1, 19, 50), isoDaysAgo(1, 20, 10), isoDaysAgo(1, 19, 30), isoDaysAgo(1, 20, 10)
    );
    insertPayment.run(
      "pay_spice_1", restSpice, brSpice, "ord_spice_1", 840, "UPI", "PAID", 0,
      "UPI", "spr_ref_1", "RCP-SPR-1", uSpiceOwner, isoDaysAgo(1, 20, 10), isoDaysAgo(1, 20, 10)
    );

    // 13. Expenses (Accurate Operating Expense Ledger for P&L)
    const insertExp = db.prepare(`
      INSERT INTO expenses (id, restaurant_id, branch_id, category, title, amount, expense_date, payment_method, vendor, notes, is_demo, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    const expRows: [string, string, string, number, number, string][] = [
      [brBandra, "RENT", "Bandra Flagship Monthly Lease", 22000, 1, "Western Realty Corp"],
      [brBandra, "STAFF_EXPENSES", "Weekly Kitchen & Service Payroll", 14500, 3, "Internal Payroll"],
      [brBandra, "INGREDIENT_PURCHASES", "Fresh Dairy & Paneer Replenishment", 4800, 2, "Sahyadri Fresh Dairy"],
      [brBandra, "INGREDIENT_PURCHASES", "Poultry & Produce Weekly Crate", 6200, 5, "Deccan Poultry & Meats"],
      [brBandra, "ELECTRICITY", "Commercial HVAC & Tandoor Power", 3400, 8, "Adani Electricity"],
      [brBandra, "PACKAGING", "Kraft Takeaway Boxes & Kulhad Cups", 1950, 6, "EcoPack India"],
      [brBandra, "MARKETING", "Instagram Local Dining Campaign", 2600, 11, "Meta Ads"],
      [brBandra, "MAINTENANCE", "Tandoor Clay Relining & Hood Clean", 2100, 14, "ChefTech Services"],
      [brBandra, "DELIVERY_EXPENSES", "Fuel & Rider Fleet Allowance", 1800, 4, "Fleet Allowance"],
      [brBlr, "RENT", "Indiranagar Studio Monthly Lease", 14000, 2, "HAL Estates"],
      [brBlr, "STAFF_EXPENSES", "Indiranagar Staff Payroll", 9200, 4, "Internal Payroll"],
      [brBlr, "INGREDIENT_PURCHASES", "Weekly Fresh Produce & Spices", 3800, 3, "Malabar Spice House"],
      [brBlr, "ELECTRICITY", "Studio Electricity Bill", 2100, 9, "BESCOM"],
      [brBlr, "OTHER", "Table Flowers & Acoustic Setup", 1200, 7, "Studio Local"],
    ];
    expRows.forEach(([br, cat, title, amt, days, vendor], idx) => {
      insertExp.run(`exp_${idx + 1}`, restChatkara, br, cat, title, amt, dateDaysAgo(days), "BANK_TRANSFER", vendor, "Recorded operating expense", uOwner);
    });

    // 14. Reservations
    const insertRes = db.prepare(`
      INSERT INTO reservations (id, reservation_code, restaurant_id, branch_id, table_id, customer_name, customer_phone, customer_email, party_size, reservation_date, reservation_time, duration_minutes, special_requests, status, handled_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 90, ?, ?, ?)
    `);
    const todayStr = dateDaysAgo(0);
    const tomorrowStr = dateDaysAgo(-1);
    insertRes.run("res_1", "RES-401", restChatkara, brBandra, "tbl_bandra_07", "Aisha & Kabir", "+91 98202 11001", "aisha@example.com", 4, todayStr, "20:00", "Anniversary corner table", "CONFIRMED", uManagerB);
    insertRes.run("res_2", "RES-402", restChatkara, brBandra, "tbl_bandra_09", "Kapoor Family Dinner", "+91 98202 11002", "kapoor@example.com", 8, todayStr, "20:30", "Kids high chair needed", "CONFIRMED", uManagerB);
    insertRes.run("res_3", "RES-403", restChatkara, brBandra, null, "Tanvi Deshpande", "+91 98202 11003", "tanvi@example.com", 2, todayStr, "21:30", "Window lounge preferred", "PENDING", null);
    insertRes.run("res_4", "RES-404", restChatkara, brBandra, null, "Nikhil Arora", "+91 98202 11004", "nikhil@example.com", 6, tomorrowStr, "19:30", "Corporate dinner, GST invoice", "PENDING", null);
    insertRes.run("res_5", "RES-405", restChatkara, brBandra, "tbl_bandra_02", "Rhea Sen", "+91 98202 11005", "rhea@example.com", 4, todayStr, "13:00", "Jain preparation for 1 guest", "SEATED", uManagerB);
    insertRes.run("res_6", "RES-406", restChatkara, brBlr, "tbl_blr_03", "Pranav Rao", "+91 98450 22001", "pranav@example.com", 4, todayStr, "20:00", "Courtyard seating", "CONFIRMED", uManagerBlr);

    // 15. Reviews & Complaints
    const insertRev = db.prepare(`
      INSERT INTO reviews (id, restaurant_id, branch_id, order_id, customer_id, customer_name, overall_rating, food_rating, service_rating, delivery_rating, comment, suggestion, is_complaint, complaint_status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const revSeeds: [number, number, number, number | null, string, string | null, number, string | null][] = [
      [5, 5, 5, null, "The 24-hour Dal Makhani and burnt garlic naan were extraordinary. Quietly the best modern Indian dining in Bandra.", null, 0, null],
      [5, 5, 4, 5, "Hyderabadi Dum Biryani arrived piping hot and sealed with saffron aroma. Packaging felt genuinely upscale.", "Add larger family combos!", 0, null],
      [4, 5, 4, null, "Smoked Paneer Tikka was tender and flavorful. Slight wait at peak hour but worth it.", null, 0, null],
      [5, 5, 5, null, "Seamless QR ordering right from Table 03 — zero awkward waving for menus and instant tracking.", null, 0, null],
      [2, 3, 2, 2, "Delivery arrived 18 minutes later than quoted and the samosa chaat turned slightly soggy.", "Pack chutneys & sev in separate compartments.", 1, "OPEN"],
      [3, 4, 3, null, "Food quality is top-notch, but table bill settlement took a bit longer during the Saturday rush.", null, 1, "IN_PROGRESS"],
      [5, 5, 5, null, "Alphonso Saffron Mango Lassi is summer in a glass. Service staff were wonderfully attentive.", null, 0, null],
      [4, 4, 5, 4, "Lovely Indiranagar courtyard vibe and killer Chilli Paneer.", null, 0, null],
    ];
    revSeeds.forEach(([ov, food, svc, del, comment, sugg, isComp, cStat], idx) => {
      const ho = historicalOrders[idx] ?? { id: null, cusId: customersSeed[idx].id, cusName: customersSeed[idx].name, branch: brBandra };
      insertRev.run(
        `rev_${idx + 1}`, restChatkara, ho.branch, ho.id, ho.cusId, ho.cusName,
        ov, food, svc, del, comment, sugg, isComp, cStat, isoDaysAgo(idx + 1, 21, 15)
      );
    });

    // 16. Staff Attendance, Shifts & Leave Requests
    const insertAtt = db.prepare(`
      INSERT INTO attendance (id, restaurant_id, branch_id, user_id, work_date, clock_in, clock_out, total_hours, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertShift = db.prepare(`
      INSERT INTO shifts (id, restaurant_id, branch_id, user_id, day_of_week, start_time, end_time, role_label)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const staffList = [uManagerB, uCashier, uKitchen, uDelivery1, uDelivery2];
    staffList.forEach((uid, sIdx) => {
      for (let d = 1; d <= 5; d++) {
        const cin = isoDaysAgo(d, 11, sIdx === 3 ? 25 : 0);
        const cout = isoDaysAgo(d, 20, sIdx % 2 === 0 ? 30 : 0);
        insertAtt.run(generateId("att"), restChatkara, brBandra, uid, dateDaysAgo(d), cin, cout, sIdx % 2 === 0 ? 9.5 : 9.0, sIdx === 3 && d === 2 ? "LATE" : "PRESENT");
      }
      // Today clocked in for active team
      if (sIdx < 4) {
        insertAtt.run(generateId("att"), restChatkara, brBandra, uid, todayStr, isoDaysAgo(0, 11, 5), null, null, "PRESENT");
      }
      // Weekly shifts (Mon-Sat)
      for (let dow = 1; dow <= 6; dow++) {
        insertShift.run(generateId("shf"), restChatkara, brBandra, uid, dow, sIdx === 2 ? "10:30" : "11:30", "21:00", sIdx === 2 ? "Kitchen Prep & Service" : "Floor Operations");
      }
    });

    db.prepare(`
      INSERT INTO leave_requests (id, restaurant_id, branch_id, user_id, start_date, end_date, reason, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run("lv_1", restChatkara, brBandra, uDelivery2, dateDaysAgo(-4), dateDaysAgo(-3), "Family function in Pune", "PENDING");
    db.prepare(`
      INSERT INTO leave_requests (id, restaurant_id, branch_id, user_id, start_date, end_date, reason, status, reviewed_by, reviewed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'APPROVED', ?, ?)
    `).run("lv_2", restChatkara, brBandra, uCashier, dateDaysAgo(10), dateDaysAgo(9), "Medical checkup", uManagerB, isoDaysAgo(12, 14, 0));

    // 17. Notifications, Print Logs & Audit Logs
    const insertNotif = db.prepare(`
      INSERT INTO notifications (id, restaurant_id, branch_id, target_role, category, title, message, severity, link_url, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertNotif.run("ntf_1", restChatkara, brBandra, "OWNER", "INVENTORY", "Low Stock Alert: Fresh Paneer", "Bandra Flagship has 4.5 kg remaining (min threshold 8 kg).", "WARNING", "/dashboard/inventory", 0, isoDaysAgo(0, 10, 15));
    insertNotif.run("ntf_2", restChatkara, brBandra, "OWNER", "INVENTORY", "Low Stock Alert: Heavy Cream & Curd", "6.2 l remaining below minimum 10 l.", "WARNING", "/dashboard/inventory", 0, isoDaysAgo(0, 10, 16));
    insertNotif.run("ntf_3", restChatkara, brBandra, "KITCHEN", "ORDER", "New Dine-In Order CHK-LIVE-01", "Table 03 ordered 3 items (High Priority).", "INFO", "/dashboard/kds", 0, new Date(now.getTime() - 4 * 60000).toISOString());
    insertNotif.run("ntf_4", restChatkara, brBandra, "MANAGER", "RESERVATION", "Pending Table Reservation RES-403", "Tanvi Deshpande requested 2 guests at 21:30 tonight.", "INFO", "/dashboard/reservations", 0, isoDaysAgo(0, 11, 20));
    insertNotif.run("ntf_5", restChatkara, brBandra, "MANAGER", "REVIEW", "Open Customer Complaint", "2-star delivery review requires resolution.", "ERROR", "/dashboard/reviews", 0, isoDaysAgo(1, 21, 30));
    insertNotif.run("ntf_6", restChatkara, brBandra, "CASHIER", "PAYMENT", "Pay at Counter Pending", "3 dine-in tables have unsettled bills.", "INFO", "/dashboard/pos", 0, isoDaysAgo(0, 12, 0));

    db.prepare(`
      INSERT INTO print_logs (id, restaurant_id, branch_id, order_id, print_type, reprint, printed_by, created_at)
      VALUES (?, ?, ?, ?, 'KOT', 0, ?, ?)
    `).run("pl_1", restChatkara, brBandra, "ord_live_2", uKitchen, isoDaysAgo(0, 12, 10));
    db.prepare(`
      INSERT INTO print_logs (id, restaurant_id, branch_id, order_id, print_type, reprint, printed_by, created_at)
      VALUES (?, ?, ?, ?, 'RECEIPT', 0, ?, ?)
    `).run("pl_2", restChatkara, brBandra, "ord_hist_1", uCashier, isoDaysAgo(0, 11, 45));

    db.prepare(`
      INSERT INTO audit_logs (id, restaurant_id, branch_id, user_id, actor_email, action, entity_type, entity_id, details_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run("aud_1", restChatkara, brBandra, uOwner, "owner@chatkara.in", "SEED_INITIALIZED", "RESTAURANT", restChatkara, JSON.stringify({ note: "Initial Chatkara SaaS demo environment configured" }), isoDaysAgo(1, 9, 0));
  });

  seedTx();
}
