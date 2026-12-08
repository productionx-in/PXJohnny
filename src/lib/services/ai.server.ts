import fs from "node:fs";
import path from "node:path";
import type { BrainScope, ModelTier, ProviderId, RuntimeMode } from "@/lib/domain/types";
import { getOllamaBaseUrl, resolveProviderRoute } from "@/lib/ai-provider";
import { dbAll, detectDbDriver, ensureDbInitialized, insertHeartbeatDb, insertUsageLogDb, type DbDriver } from "@/lib/db/client.server";
import { demoAIProvider } from "./demo-ai";
import { discoverLocalContext, runLocalClaudeCli } from "./local-claude.server";

export interface ServerConnectionStatus {
  runtimeMode: RuntimeMode;
  dbDriver: DbDriver;
  aiMode: "connected" | "local" | "standby";
  lovableGateway: boolean;
  providers: Record<ProviderId, boolean>;
  supabaseConfigured: boolean;
  localBridgeOnline: boolean;
  localContext: {
    skillsCount: number;
    brainFilesCount: number;
    personalBrainFilesCount: number;
  };
  mail: {
    gmail: boolean;
    resend: boolean;
    mode: "connected" | "standby";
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
  brainScope?: BrainScope | undefined;
  provider: ProviderId;
  model: string;
  tier?: ModelTier | undefined;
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
  "OLLAMA_BASE_URL",
  "AI_DEFAULT_PROVIDER",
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

export function getRuntimeMode(): RuntimeMode {
  const raw = readEnv("RUNTIME_MODE")?.toLowerCase();
  if (raw === "cloud" || raw === "local") return raw;
  if (process.env["VERCEL"] === "1" || process.env["VERCEL_ENV"]) return "cloud";
  return "local";
}

export async function isLocalBridgeOnline(): Promise<boolean> {
  try {
    await ensureDbInitialized();
    const rows = await dbAll<{ started_at: string }>(
      "SELECT started_at FROM heartbeats WHERE agent_id = 'local_bridge' ORDER BY started_at DESC LIMIT 1",
    );
    const ts = rows[0]?.started_at;
    if (!ts) return false;
    return Date.now() - new Date(ts).getTime() < 45_000;
  } catch {
    return false;
  }
}

export function getConnectionStatus(localBridgeOnline = false): ServerConnectionStatus {
  const runtimeMode = getRuntimeMode();
  const dbDriver = detectDbDriver();
  const lovableGateway = Boolean(readEnv("LOVABLE_API_KEY"));
  const ollamaConfigured = Boolean(readEnv("OLLAMA_BASE_URL"));
  const providers: Record<ProviderId, boolean> = {
    "claude-cli": runtimeMode === "local",
    ollama: ollamaConfigured,
    openai: Boolean(readEnv("OPENAI_API_KEY")),
    anthropic: Boolean(readEnv("ANTHROPIC_API_KEY")),
    google: Boolean(readEnv("GOOGLE_AI_API_KEY")),
  };
  const hasApiKey = lovableGateway || ollamaConfigured || providers.openai || providers.anthropic || providers.google;
  const aiMode = hasApiKey ? "connected" : runtimeMode === "local" ? "local" : "standby";
  const supabaseConfigured = Boolean(
    (readEnv("SUPABASE_URL") || readEnv("VITE_SUPABASE_URL")) &&
      (readEnv("SUPABASE_PUBLISHABLE_KEY") || readEnv("VITE_SUPABASE_PUBLISHABLE_KEY")),
  );
  const gmail = Boolean(readEnv("GMAIL_ACCESS_TOKEN"));
  const resend = Boolean(readEnv("RESEND_API_KEY"));
  const ctx = runtimeMode === "local" ? discoverLocalContext() : { skills: [], brainFiles: [], personalBrainFiles: [] };
  return {
    runtimeMode,
    dbDriver,
    aiMode,
    lovableGateway,
    providers,
    supabaseConfigured,
    localBridgeOnline,
    localContext: {
      skillsCount: ctx.skills.length,
      brainFilesCount: ctx.brainFiles.length,
      personalBrainFilesCount: ctx.personalBrainFiles.length,
    },
    mail: {
      gmail,
      resend,
      mode: gmail || resend ? "connected" : "standby",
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

async function recordTelemetry(opts: {
  companyId: string;
  agentId?: string | undefined;
  provider: string;
  model: string;
  tokens: number;
  summary: string;
}) {
  try {
    await ensureDbInitialized();
    const ts = new Date().toISOString();
    const idSuffix = Math.random().toString(36).slice(2, 9);
    await Promise.all([
      insertUsageLogDb({
        id: `us_${idSuffix}`,
        companyId: opts.companyId,
        ...(opts.agentId ? { agentId: opts.agentId } : {}),
        provider: opts.provider,
        model: opts.model,
        tokens: opts.tokens,
        costEur: Number(((opts.tokens / 1000) * 0.003).toFixed(4)),
        createdAt: ts,
      }),
      insertHeartbeatDb({
        id: `hb_${idSuffix}`,
        companyId: opts.companyId,
        agentId: opts.agentId ?? "ag_orch",
        trigger: "command",
        status: "succeeded",
        summary: opts.summary.slice(0, 140),
        startedAt: ts,
        finishedAt: ts,
      }),
    ]);
  } catch {
    // Non-fatal if DB is read-only or unavailable in tests
  }
}

export async function executeAgentCompletion(input: AgentCommandInput): Promise<AgentCommandResult> {
  const systemPrompt = buildSystemPrompt(input);
  const runtimeMode = getRuntimeMode();
  const defaultOverrideRaw = readEnv("AI_DEFAULT_PROVIDER") as ProviderId | undefined;
  const route = resolveProviderRoute({
    provider: input.provider,
    model: input.model,
    tier: input.tier,
    defaultOverride: defaultOverrideRaw,
  });

  const openAiKey = readEnv("OPENAI_API_KEY");
  const anthropicKey = readEnv("ANTHROPIC_API_KEY");
  const googleKey = readEnv("GOOGLE_AI_API_KEY");
  const lovableKey = readEnv("LOVABLE_API_KEY");
  const ollamaUrl = readEnv("OLLAMA_BASE_URL");

  if (route.provider === "ollama" || (ollamaUrl && route.provider !== "openai" && route.provider !== "anthropic" && route.provider !== "google")) {
    const out = await callOpenAICompatible({
      url: `${getOllamaBaseUrl(ollamaUrl)}/chat/completions`,
      apiKey: "ollama",
      model: route.model,
      systemPrompt,
      messages: input.messages,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
      providerLabel: "Ollama",
    });
    await recordTelemetry({ companyId: input.companyId, agentId: input.agentId, provider: "ollama", model: route.model, tokens: out.tokens ?? 0, summary: out.content });
    return { ...out, mode: "connected", providerUsed: "ollama", modelUsed: route.model };
  }

  if (route.provider === "openai" && openAiKey) {
    const out = await callOpenAICompatible({
      url: "https://api.openai.com/v1/chat/completions",
      apiKey: openAiKey,
      model: route.model,
      systemPrompt,
      messages: input.messages,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
      providerLabel: "OpenAI",
    });
    await recordTelemetry({ companyId: input.companyId, agentId: input.agentId, provider: "openai", model: route.model, tokens: out.tokens ?? 0, summary: out.content });
    return { ...out, mode: "connected", providerUsed: "openai", modelUsed: route.model };
  }

  if (route.provider === "anthropic" && anthropicKey) {
    const out = await callAnthropic({
      apiKey: anthropicKey,
      model: route.model,
      systemPrompt,
      messages: input.messages,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
    });
    await recordTelemetry({ companyId: input.companyId, agentId: input.agentId, provider: "anthropic", model: route.model, tokens: out.tokens ?? 0, summary: out.content });
    return { ...out, mode: "connected", providerUsed: "anthropic", modelUsed: route.model };
  }

  if (route.provider === "google" && googleKey) {
    const out = await callGoogleGemini({
      apiKey: googleKey,
      model: route.model,
      systemPrompt,
      messages: input.messages,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
    });
    await recordTelemetry({ companyId: input.companyId, agentId: input.agentId, provider: "google", model: route.model, tokens: out.tokens ?? 0, summary: out.content });
    return { ...out, mode: "connected", providerUsed: "google", modelUsed: route.model };
  }

  if (lovableKey) {
    const gatewayModel = route.model.includes("/") ? route.model : `${route.provider}/${route.model}`;
    const out = await callOpenAICompatible({
      url: "https://ai.gateway.lovable.dev/v1/chat/completions",
      apiKey: lovableKey,
      model: gatewayModel,
      systemPrompt,
      messages: input.messages,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
      providerLabel: "AI Gateway",
    });
    await recordTelemetry({ companyId: input.companyId, agentId: input.agentId, provider: "gateway", model: gatewayModel, tokens: out.tokens ?? 0, summary: out.content });
    return { ...out, mode: "connected", providerUsed: "gateway", modelUsed: gatewayModel };
  }

  if (runtimeMode === "local" || route.provider === "claude-cli") {
    try {
      const lastUserMsg = input.messages.filter((m) => m.role === "user").pop()?.content ?? "";
      const localOut = await runLocalClaudeCli({
        prompt: lastUserMsg,
        systemPrompt,
        brainScope: input.brainScope,
      });
      await recordTelemetry({ companyId: input.companyId, agentId: input.agentId, provider: "claude-cli", model: "local-claude", tokens: 0, summary: localOut.content });
      return { content: localOut.content, mode: "connected", providerUsed: "claude-cli", modelUsed: "local-claude" };
    } catch {
      // Fall through if claude CLI is not installed
    }
  }

  const demo = await demoAIProvider.complete({
    companyId: input.companyId,
    ...(input.agentId !== undefined ? { agentId: input.agentId } : {}),
    provider: route.provider,
    model: route.model,
    messages: input.messages,
  });
  return {
    content: demo.content,
    mode: "demo",
    providerUsed: route.provider,
    modelUsed: route.model,
    tokens: demo.tokens,
  };
}
