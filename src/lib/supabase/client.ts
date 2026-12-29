/**
 * Supabase Integration Adapter
 * ------------------------------------------------------------------------
 * When NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set,
 * production deployments can switch persistence, Auth, Realtime, and Storage
 * to Supabase PostgreSQL using the schema in:
 *   supabase/migrations/0001_chatkara_supabase_rls.sql
 *
 * In local/self-hosted mode (when env vars are unset), Chatkara runs seamlessly
 * on the built-in SQLite WAL relational engine + HMAC session Auth + SSE bus.
 */

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getSupabaseStatus() {
  const configured = isSupabaseConfigured();
  return {
    configured,
    mode: configured ? "SUPABASE_CLOUD" : "LOCAL_SQLITE_ENGINE",
    realtime: configured ? "Supabase Realtime (Postgres Changes)" : "Server-Sent Events (SSE Pub/Sub)",
    storage: configured ? "Supabase Storage Bucket" : "Validated Local Uploads (/public/uploads)",
  };
}
