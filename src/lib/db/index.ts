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
  addColumnIfMissing("orders", "waiter_name", "waiter_name TEXT");
  addColumnIfMissing("orders", "collected_at", "collected_at TEXT");
  addColumnIfMissing("orders", "collected_by", "collected_by TEXT");
  addColumnIfMissing("orders", "served_at", "served_at TEXT");
  addColumnIfMissing("menu_items", "is_archived", "is_archived INTEGER NOT NULL DEFAULT 0");

  db.exec(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Keep demo SaaS package pricing consistent: BASIC ₹2,999, STANDARD ₹6,999, PREMIUM ₹9,999
  db.prepare(`UPDATE plans SET code = 'BASIC', name = 'Basic', price_monthly = 2999 WHERE id = 'plan_starter'`).run();
  db.prepare(`UPDATE plans SET code = 'STANDARD', name = 'Standard', price_monthly = 6999 WHERE id = 'plan_growth'`).run();
  db.prepare(`UPDATE plans SET code = 'PREMIUM', name = 'Premium', price_monthly = 9999 WHERE id = 'plan_enterprise'`).run();
}

export function withTransaction<T>(fn: (db: Database.Database) => T): T {
  const db = getDb();
  const tx = db.transaction(() => fn(db));
  return tx();
}
