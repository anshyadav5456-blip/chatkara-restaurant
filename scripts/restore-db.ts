/**
 * Safe SQLite Database Restore & Integrity Verification Script
 * Usage: npx tsx scripts/restore-db.ts <backup-file-path> [target-db-path]
 * NOTE: Defaults to verifying into a safe restore path unless target is explicitly given.
 */
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

async function main() {
  const backupPath = process.argv[2] ? path.resolve(process.argv[2]) : "";
  if (!backupPath || !fs.existsSync(backupPath)) {
    throw new Error("Provide a valid backup file path: npx tsx scripts/restore-db.ts <backup.db> [target.db]");
  }
  const targetPath = process.argv[3]
    ? path.resolve(process.argv[3])
    : path.resolve(`./data/backups/restored-verify-${Date.now()}.db`);

  // Validate source backup BEFORE overwriting anything
  const srcCheck = new Database(backupPath, { readonly: true });
  const srcIntegrity = srcCheck.pragma("integrity_check", { simple: true });
  const srcOrders = (srcCheck.prepare(`SELECT COUNT(*) AS c FROM orders`).get() as { c: number }).c;
  srcCheck.close();
  if (srcIntegrity !== "ok") throw new Error(`Source backup failed integrity check: ${srcIntegrity}`);

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.copyFileSync(backupPath, targetPath);

  const dst = new Database(targetPath, { readonly: true });
  const dstIntegrity = dst.pragma("integrity_check", { simple: true });
  const dstOrders = (dst.prepare(`SELECT COUNT(*) AS c FROM orders`).get() as { c: number }).c;
  dst.close();

  if (dstIntegrity !== "ok" || dstOrders !== srcOrders) {
    throw new Error(`Restore verification mismatch! integrity=${dstIntegrity}, orders=${dstOrders}/${srcOrders}`);
  }
  console.log(JSON.stringify({ ok: true, backupPath, targetPath, integrity: dstIntegrity, ordersRestored: dstOrders }));
}

main().catch((err) => {
  console.error("RESTORE FAILED:", err);
  process.exit(1);
});
