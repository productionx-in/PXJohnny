import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const commandSchema = z.object({
  companyId: z.string().min(1),
  agentId: z.string().optional(),
  agentName: z.string().optional(),
  instructions: z.string().optional(),
  provider: z.enum(["openai", "anthropic", "google"]),
  model: z.string().min(1),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().positive().max(32000).optional(),
  messages: z.array(
    z.object({
      role: z.enum(["user", "assistant", "system"]),
      content: z.string(),
    }),
  ),
});

/** Returns which server-side AI keys and backend connections are configured (booleans only). */
export const getServerConnectionStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { getConnectionStatus } = await import("./ai.server");
  return getConnectionStatus();
});

/** Runs an agent command on the server using configured AI keys or Lovable AI Gateway, falling back to demo mode. */
export const runAgentCommand = createServerFn({ method: "POST" })
  .inputValidator(commandSchema)
  .handler(async ({ data }) => {
    const { executeAgentCompletion } = await import("./ai.server");
    return executeAgentCompletion(data);
  });
