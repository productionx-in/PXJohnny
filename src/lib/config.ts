/**
 * Runtime configuration. Only PUBLIC values may be read here (VITE_* are bundled into the browser).
 * Server secrets (OPENAI_API_KEY, ANTHROPIC_API_KEY, GOOGLE_AI_API_KEY, DATABASE_URL, etc.)
 * are read exclusively inside *.server.ts modules.
 */
const env = import.meta.env as Record<string, string | undefined>;

export const config = {
  supabaseUrl: env["VITE_SUPABASE_URL"],
  supabasePublishableKey: env["VITE_SUPABASE_PUBLISHABLE_KEY"],
  defaultCompanySlug: env["VITE_DEFAULT_COMPANY"] ?? "production-x",
};

export type ConnectionMode = "local" | "cloud" | "connected" | "standby" | "demo";

export const connection = {
  data: "local" as ConnectionMode,
  ai: "standby" as ConnectionMode,
  integrations: "standby" as ConnectionMode,
};
