import fs from "node:fs";
import path from "node:path";
import type { ProviderId } from "@/lib/domain/types";
import { demoAIProvider } from "./demo-ai";

export interface ServerConnectionStatus {
  aiMode: "connected" | "demo";
  lovableGateway: boolean;
  providers: Record<ProviderId, boolean>;
  supabaseConfigured: boolean;
  mail: {
    gmail: boolean;
    resend: boolean;
    mode: "connected" | "demo";
  };
}

export interface AgentCommandMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface AgentCommandInput {
  companyId: string;
  agentId?: string | undefined;
  agentName?: string | undefined;
  instructions?: string | undefined;
  provider: ProviderId;
  model: string;
  temperature?: number | undefined;
  maxTokens?: number | undefined;
  messages: AgentCommandMessage[];
}

export interface AgentCommandResult {
  content: string;
  mode: "connected" | "demo";
  providerUsed: string;
  modelUsed: string;
  tokens?: number | undefined;
}

const MANAGED_ENV_KEYS = [
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "GOOGLE_AI_API_KEY",
  "GMAIL_ACCESS_TOKEN",
  "RESEND_API_KEY",
  "RESEND_FROM_EMAIL",
] as const;

export type ManagedEnvKey = (typeof MANAGED_ENV_KEYS)[number];

let localEnvLoaded = false;

function loadLocalEnvOnce() {
  if (localEnvLoaded) return;
  localEnvLoaded = true;
  try {
    const envPath = path.join(process.cwd(), ".env.local");
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore on read-only / edge runtimes
  }
}

export function readEnv(name: string): string | undefined {
  loadLocalEnvOnce();
  const val = process.env[name]?.trim();
  return val ? val : undefined;
}

export function saveServerApiKeys(updates: Partial<Record<ManagedEnvKey, string | undefined>>): {
  persistedToDisk: boolean;
  status: ServerConnectionStatus;
} {
  loadLocalEnvOnce();
  for (const key of MANAGED_ENV_KEYS) {
    if (!(key in updates)) continue;
    const val = updates[key]?.trim();
    if (val) process.env[key] = val;
    else delete process.env[key];
  }

  let persistedToDisk = false;
  try {
    const envPath = path.join(process.cwd(), ".env.local");
    const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8").split(/\r?\n/) : [];
    const managedSet = new Set<string>(MANAGED_ENV_KEYS);
    const preserved = existing.filter((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return Boolean(trimmed);
      const eq = trimmed.indexOf("=");
      if (eq <= 0) return true;
      return !managedSet.has(trimmed.slice(0, eq).trim());
    });
    for (const key of MANAGED_ENV_KEYS) {
      const val = process.env[key]?.trim();
      if (val) {
        const escaped = val.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
        preserved.push(`${key}="${escaped}"`);
      }
    }
    fs.writeFileSync(envPath, `${preserved.join("\n")}\n`, "utf8");
    persistedToDisk = true;
  } catch {
    persistedToDisk = false;
  }

  return { persistedToDisk, status: getConnectionStatus() };
}

export function getConnectionStatus(): ServerConnectionStatus {
  const lovableGateway = Boolean(readEnv("LOVABLE_API_KEY"));
  const providers: Record<ProviderId, boolean> = {
    openai: Boolean(readEnv("OPENAI_API_KEY")),
    anthropic: Boolean(readEnv("ANTHROPIC_API_KEY")),
    google: Boolean(readEnv("GOOGLE_AI_API_KEY")),
  };
  const aiMode =
    lovableGateway || providers.openai || providers.anthropic || providers.google ? "connected" : "demo";
  const supabaseConfigured = Boolean(
    (readEnv("SUPABASE_URL") || readEnv("VITE_SUPABASE_URL")) &&
      (readEnv("SUPABASE_PUBLISHABLE_KEY") || readEnv("VITE_SUPABASE_PUBLISHABLE_KEY")),
  );
  const gmail = Boolean(readEnv("GMAIL_ACCESS_TOKEN"));
  const resend = Boolean(readEnv("RESEND_API_KEY"));
  return {
    aiMode,
    lovableGateway,
    providers,
    supabaseConfigured,
    mail: {
      gmail,
      resend,
      mode: gmail || resend ? "connected" : "demo",
    },
  };
}

function buildSystemPrompt(input: AgentCommandInput): string {
  const base = input.instructions?.trim();
  const agentLabel = input.agentName ? `You are ${input.agentName} for Production X.` : "You are an AI agent for Production X.";
  return base ? `${agentLabel}\n\n${base}` : agentLabel;
}

async function callOpenAICompatible(opts: {
  url: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: AgentCommandMessage[];
  temperature?: number | undefined;
  maxTokens?: number | undefined;
  providerLabel: string;
}): Promise<{ content: string; tokens?: number | undefined }> {
  const payloadMessages = [
    { role: "system" as const, content: opts.systemPrompt },
    ...opts.messages.filter((m) => m.role !== "system"),
  ];
  const res = await fetch(opts.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify({
      model: opts.model,
      messages: payloadMessages,
      ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
      ...(opts.maxTokens !== undefined ? { max_tokens: opts.maxTokens } : {}),
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`${opts.providerLabel} error (${res.status}): ${errText.slice(0, 240)}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { total_tokens?: number };
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error(`${opts.providerLabel} returned an empty response.`);
  return { content, tokens: data.usage?.total_tokens };
}

async function callAnthropic(opts: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: AgentCommandMessage[];
  temperature?: number | undefined;
  maxTokens?: number | undefined;
}): Promise<{ content: string; tokens?: number | undefined }> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": opts.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: opts.model,
      system: opts.systemPrompt,
      max_tokens: opts.maxTokens ?? 1024,
      ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
      messages: opts.messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ role: m.role, content: m.content })),
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Anthropic error (${res.status}): ${errText.slice(0, 240)}`);
  }
  const data = (await res.json()) as {
    content?: { type?: string; text?: string }[];
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  const content = data.content?.find((c) => c.type === "text")?.text?.trim();
  if (!content) throw new Error("Anthropic returned an empty response.");
  const tokens =
    data.usage?.input_tokens !== undefined && data.usage?.output_tokens !== undefined
      ? data.usage.input_tokens + data.usage.output_tokens
      : undefined;
  return { content, tokens };
}

async function callGoogleGemini(opts: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: AgentCommandMessage[];
  temperature?: number | undefined;
  maxTokens?: number | undefined;
}): Promise<{ content: string; tokens?: number | undefined }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(opts.model)}:generateContent?key=${encodeURIComponent(opts.apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.systemPrompt }] },
      contents: opts.messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
      generationConfig: {
        ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
        ...(opts.maxTokens !== undefined ? { maxOutputTokens: opts.maxTokens } : {}),
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Google Gemini error (${res.status}): ${errText.slice(0, 240)}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    usageMetadata?: { totalTokenCount?: number };
  };
  const content = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!content) throw new Error("Google Gemini returned an empty response.");
  return { content, tokens: data.usageMetadata?.totalTokenCount };
}

export async function executeAgentCompletion(input: AgentCommandInput): Promise<AgentCommandResult> {
  const systemPrompt = buildSystemPrompt(input);
  const openAiKey = readEnv("OPENAI_API_KEY");
  const anthropicKey = readEnv("ANTHROPIC_API_KEY");
  const googleKey = readEnv("GOOGLE_AI_API_KEY");
  const lovableKey = readEnv("LOVABLE_API_KEY");

  if (input.provider === "openai" && openAiKey) {
    const out = await callOpenAICompatible({
      url: "https://api.openai.com/v1/chat/completions",
      apiKey: openAiKey,
      model: input.model,
      systemPrompt,
      messages: input.messages,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
      providerLabel: "OpenAI",
    });
    return { ...out, mode: "connected", providerUsed: "openai", modelUsed: input.model };
  }

  if (input.provider === "anthropic" && anthropicKey) {
    const out = await callAnthropic({
      apiKey: anthropicKey,
      model: input.model,
      systemPrompt,
      messages: input.messages,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
    });
    return { ...out, mode: "connected", providerUsed: "anthropic", modelUsed: input.model };
  }

  if (input.provider === "google" && googleKey) {
    const out = await callGoogleGemini({
      apiKey: googleKey,
      model: input.model,
      systemPrompt,
      messages: input.messages,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
    });
    return { ...out, mode: "connected", providerUsed: "google", modelUsed: input.model };
  }

  if (lovableKey) {
    const gatewayModel = input.model.includes("/") ? input.model : `${input.provider}/${input.model}`;
    const out = await callOpenAICompatible({
      url: "https://ai.gateway.lovable.dev/v1/chat/completions",
      apiKey: lovableKey,
      model: gatewayModel,
      systemPrompt,
      messages: input.messages,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
      providerLabel: "Lovable AI Gateway",
    });
    return { ...out, mode: "connected", providerUsed: "lovable", modelUsed: gatewayModel };
  }

  const demo = await demoAIProvider.complete({
    companyId: input.companyId,
    ...(input.agentId !== undefined ? { agentId: input.agentId } : {}),
    provider: input.provider,
    model: input.model,
    messages: input.messages,
  });
  return {
    content: demo.content,
    mode: "demo",
    providerUsed: input.provider,
    modelUsed: input.model,
    tokens: demo.tokens,
  };
}
