import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const providerEnum = z.enum(["claude-cli", "ollama", "openai", "anthropic", "google"]);

const commandSchema = z.object({
  companyId: z.string().min(1),
  agentId: z.string().optional(),
  agentName: z.string().optional(),
  instructions: z.string().optional(),
  brainScope: z.enum(["company", "personal"]).optional(),
  provider: providerEnum,
  model: z.string().min(1),
  tier: z.enum(["fast", "balanced", "heavy"]).optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().positive().max(32000).optional(),
  messages: z.array(
    z.object({
      role: z.enum(["user", "assistant", "system"]),
      content: z.string(),
    }),
  ),
});

/** Returns server connection status, runtime mode, and whether Local Bridge is online. */
export const getServerConnectionStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { getConnectionStatus, isLocalBridgeOnline } = await import("./ai.server");
  const bridgeOnline = await isLocalBridgeOnline();
  return getConnectionStatus(bridgeOnline);
});

const apiKeysSchema = z.object({
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  GOOGLE_AI_API_KEY: z.string().optional(),
  OLLAMA_BASE_URL: z.string().optional(),
  AI_DEFAULT_PROVIDER: z.string().optional(),
  GMAIL_ACCESS_TOKEN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().optional(),
});

/** Saves API keys into server runtime env and local .env.local without exposing them to the browser. */
export const saveApiKeysServerFn = createServerFn({ method: "POST" })
  .inputValidator(apiKeysSchema)
  .handler(async ({ data }) => {
    const { saveServerApiKeys } = await import("./ai.server");
    return saveServerApiKeys(data);
  });

/** Runs an agent command on the server using configured AI provider, Ollama, or local Claude CLI. */
export const runAgentCommand = createServerFn({ method: "POST" })
  .inputValidator(commandSchema)
  .handler(async ({ data }) => {
    const { executeAgentCompletion } = await import("./ai.server");
    return executeAgentCompletion(data);
  });
