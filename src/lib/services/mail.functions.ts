import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const syncInboxServerFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ maxResults: z.number().int().min(1).max(25).default(10) }))
  .handler(async ({ data }) => {
    const { syncInboxMessages } = await import("./mail.server");
    return syncInboxMessages(data.maxResults);
  });

export const triageLeadEmailServerFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      companyId: z.string().min(1),
      agentName: z.string().optional(),
      instructions: z.string().optional(),
      provider: z.enum(["claude-cli", "ollama", "openai", "anthropic", "google"]),
      model: z.string().min(1),
      temperature: z.number().min(0).max(2).optional(),
      maxTokens: z.number().int().positive().max(32000).optional(),
      mail: z.object({
        fromName: z.string().min(1),
        fromEmail: z.string().min(1),
        subject: z.string().min(1),
        body: z.string().min(1),
      }),
    }),
  )
  .handler(async ({ data }) => {
    const { triageLeadEmail } = await import("./mail.server");
    return triageLeadEmail(data);
  });

export const sendApprovedEmailServerFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      toEmail: z.string().email(),
      toName: z.string().min(1),
      subject: z.string().min(1),
      body: z.string().min(1),
    }),
  )
  .handler(async ({ data }) => {
    const { sendApprovedEmail } = await import("./mail.server");
    return sendApprovedEmail(data);
  });
