import { getDb } from "./index";

const db = getDb();
const restaurants = db.prepare(`SELECT COUNT(*) AS c FROM restaurants`).get() as { c: number };
const menu = db.prepare(`SELECT COUNT(*) AS c FROM menu_items`).get() as { c: number };
const orders = db.prepare(`SELECT COUNT(*) AS c FROM orders`).get() as { c: number };
const tables = db.prepare(`SELECT COUNT(*) AS c FROM restaurant_tables`).get() as { c: number };
console.log(`Database ready -> restaurants=${restaurants.c}, menu_items=${menu.c}, orders=${orders.c}, tables=${tables.c}`);
