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

/** The app currently uses local demo storage; public backend config alone does not connect a repository. */
export const connection = {
  data: "demo" as ConnectionMode,
  ai: "demo" as ConnectionMode,
  integrations: "demo" as ConnectionMode,
};
