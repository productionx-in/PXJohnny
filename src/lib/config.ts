/**
 * Runtime configuration. Only PUBLIC values may be read here (VITE_* are bundled into the browser).
 * Provider API keys (OPENAI_API_KEY, ANTHROPIC_API_KEY, GOOGLE_AI_API_KEY) belong in server-side
 * secrets and must only be read inside server functions — never in this file.
 */
const env = import.meta.env as Record<string, string | undefined>;

export const config = {
  supabaseUrl: env["VITE_SUPABASE_URL"],
  supabasePublishableKey: env["VITE_SUPABASE_PUBLISHABLE_KEY"],
  defaultCompanySlug: env["VITE_DEFAULT_COMPANY"] ?? "production-x",
};

export type ConnectionMode = "demo" | "connected";

/** Backend counts as connected only when public backend config is present. AI execution stays demo until a server function is wired. */
export const connection = {
  data: (config.supabaseUrl && config.supabasePublishableKey ? "connected" : "demo") as ConnectionMode,
  ai: "demo" as ConnectionMode,
  integrations: "demo" as ConnectionMode,
};
