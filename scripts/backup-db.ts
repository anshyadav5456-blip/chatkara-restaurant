/**
 * Safe Online SQLite WAL Database Backup Script
 * Usage: npx tsx scripts/backup-db.ts [optional-destination-path]
 */
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

async function main() {
  const srcPath = path.resolve(process.env.DATABASE_PATH || "./data/chatkara.db");
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Database file not found at ${srcPath}`);
  }
  const backupsDir = path.resolve("./data/backups");
  fs.mkdirSync(backupsDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const destPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(backupsDir, `chatkara-backup-${stamp}.db`);

  const db = new Database(srcPath, { readonly: true });
  try {
    await db.backup(destPath);
  } finally {
    db.close();
  }

  // Verify integrity of generated backup
  const check = new Database(destPath, { readonly: true });
  const integrity = check.pragma("integrity_check", { simple: true });
  const orders = (check.prepare(`SELECT COUNT(*) AS c FROM orders`).get() as { c: number }).c;
  const restaurants = (check.prepare(`SELECT COUNT(*) AS c FROM restaurants`).get() as { c: number }).c;
  check.close();

  if (integrity !== "ok") throw new Error(`Backup integrity check failed: ${integrity}`);
  const size = fs.statSync(destPath).size;
  console.log(JSON.stringify({ ok: true, srcPath, destPath, sizeBytes: size, integrity, restaurants, orders }));
}

main().catch((err) => {
  console.error("BACKUP FAILED:", err);
  process.exit(1);
});
