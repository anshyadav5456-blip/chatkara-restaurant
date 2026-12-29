import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { seedDatabase } from "./seed";

const globalForDb = globalThis as unknown as {
  __chatkaraDb?: Database.Database;
};

function resolveDbPath(): string {
  const envPath = process.env.DATABASE_PATH;
  if (envPath && path.isAbsolute(envPath)) return envPath;
  const rel = envPath || "./data/chatkara.db";
  return path.join(/*turbopackIgnore: true*/ process.cwd(), rel);
}

export function getDb(): Database.Database {
  if (globalForDb.__chatkaraDb) {
    return globalForDb.__chatkaraDb;
  }

  const dbPath = resolveDbPath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");

  const schemaPath = path.join(process.cwd(), "src/lib/db/schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf-8");
  db.exec(schemaSql);

  runSafeMigrations(db);

  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM restaurants`)
    .get() as { cnt: number };

  if (countRow.cnt === 0) {
    seedDatabase(db);
  }

  globalForDb.__chatkaraDb = db;
  return db;
}

function runSafeMigrations(db: Database.Database): void {
  const addColumnIfMissing = (table: string, column: string, ddl: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
    }
  };

  addColumnIfMissing("restaurant_settings", "upi_id", "upi_id TEXT DEFAULT 'chatkara@upi'");
  addColumnIfMissing("restaurant_settings", "upi_qr_image_url", "upi_qr_image_url TEXT");
  addColumnIfMissing("restaurant_settings", "payment_qr_note", "payment_qr_note TEXT DEFAULT 'Scan with any UPI app (GPay, PhonePe, Paytm). Demo mode: confirm payment below.'");
  addColumnIfMissing("restaurant_settings", "opening_hours", "opening_hours TEXT DEFAULT '10:00 - 23:30'");
  addColumnIfMissing("restaurant_settings", "require_online_prepayment", "require_online_prepayment INTEGER NOT NULL DEFAULT 1");
  addColumnIfMissing("restaurant_settings", "allow_pay_at_counter", "allow_pay_at_counter INTEGER NOT NULL DEFAULT 1");
  addColumnIfMissing("orders", "waiter_name", "waiter_name TEXT");
  addColumnIfMissing("orders", "collected_at", "collected_at TEXT");
  addColumnIfMissing("orders", "collected_by", "collected_by TEXT");
  addColumnIfMissing("orders", "served_at", "served_at TEXT");
  addColumnIfMissing("orders", "reject_reason", "reject_reason TEXT");
  addColumnIfMissing("payments", "webhook_verified_at", "webhook_verified_at TEXT");
  addColumnIfMissing("menu_items", "is_archived", "is_archived INTEGER NOT NULL DEFAULT 0");

  // Rebuild orders table safely if AWAITING_PAYMENT CHECK constraint is absent (existing DBs)
  const ordMeta = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='orders'`)
    .get() as { sql: string } | undefined;
  if (ordMeta && !ordMeta.sql.includes("AWAITING_PAYMENT")) {
    const newSql = ordMeta.sql
      .replace(/CREATE TABLE\s+orders/i, "CREATE TABLE orders_new")
      .replace(
        /'NEW','ACCEPTED'/,
        "'AWAITING_PAYMENT','NEW','ACCEPTED'"
      );
    const cols = (db.prepare(`PRAGMA table_info(orders)`).all() as { name: string }[]).map((c) => c.name);
    const colList = cols.join(", ");
    db.pragma("foreign_keys = OFF");
    try {
      db.transaction(() => {
        db.exec(newSql);
        db.exec(`INSERT INTO orders_new (${colList}) SELECT ${colList} FROM orders`);
        db.exec(`DROP TABLE orders`);
        db.exec(`ALTER TABLE orders_new RENAME TO orders`);
        db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_rest ON orders(restaurant_id)`);
        db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_branch ON orders(branch_id)`);
        db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`);
        db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at)`);
        db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_table ON orders(table_id)`);
      })();
    } finally {
      db.pragma("foreign_keys = ON");
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS kitchen_events (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
      branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT,
      note TEXT,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_kitchen_events_order ON kitchen_events(order_id);

    CREATE TABLE IF NOT EXISTS webhook_events (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      event_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      processed_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (provider, event_id)
    );

    CREATE TABLE IF NOT EXISTS billing_invoices (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
      subscription_id TEXT REFERENCES subscriptions(id) ON DELETE SET NULL,
      invoice_number TEXT UNIQUE NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID','FAILED','REFUNDED')),
      gateway_ref TEXT,
      period_start TEXT,
      period_end TEXT,
      paid_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS error_logs (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT REFERENCES restaurants(id) ON DELETE SET NULL,
      severity TEXT NOT NULL DEFAULT 'ERROR' CHECK (severity IN ('WARN','ERROR','CRITICAL')),
      source TEXT NOT NULL,
      message TEXT NOT NULL,
      metadata_json TEXT,
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT REFERENCES restaurants(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW','NORMAL','HIGH','URGENT')),
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','RESOLVED','CLOSED')),
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Keep SaaS package pricing consistent: BASIC ₹2,999, STANDARD ₹6,999, PREMIUM ₹9,999
  db.prepare(`UPDATE plans SET code = 'BASIC', name = 'Basic', price_monthly = 2999 WHERE id = 'plan_starter'`).run();
  db.prepare(`UPDATE plans SET code = 'STANDARD', name = 'Standard', price_monthly = 6999 WHERE id = 'plan_growth'`).run();
  db.prepare(`UPDATE plans SET code = 'PREMIUM', name = 'Premium', price_monthly = 9999 WHERE id = 'plan_enterprise'`).run();
}

export function withTransaction<T>(fn: (db: Database.Database) => T): T {
  const db = getDb();
  const tx = db.transaction(() => fn(db));
  return tx();
}
