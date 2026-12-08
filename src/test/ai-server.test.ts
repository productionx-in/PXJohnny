import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveProviderRoute } from "@/lib/ai-provider";
import { executeAgentCompletion, getConnectionStatus } from "@/lib/services/ai.server";

const ENV_KEYS = [
  "LOVABLE_API_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "GOOGLE_AI_API_KEY",
  "OLLAMA_BASE_URL",
  "AI_DEFAULT_PROVIDER",
] as const;

describe("server-side AI routing", () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it("reports local mode when no AI keys are configured in local runtime", () => {
    const status = getConnectionStatus();
    expect(status.aiMode).toBe("local");
    expect(status.lovableGateway).toBe(false);
    expect(status.providers).toEqual({
      "claude-cli": true,
      ollama: false,
      openai: false,
      anthropic: false,
      google: false,
    });
  });

  it("resolves model-agnostic provider tiers for ollama override", () => {
    const route = resolveProviderRoute({
      provider: "claude-cli",
      model: "claude-opus-4",
      tier: "heavy",
      defaultOverride: "ollama",
    });
    expect(route.provider).toBe("ollama");
    expect(route.model).toBe("llama3.3:70b");
  });

  it("reports connected mode when a provider key or Lovable gateway key is set", () => {
    process.env["OPENAI_API_KEY"] = "sk-test";
    const status = getConnectionStatus();
    expect(status.aiMode).toBe("connected");
    expect(status.providers.openai).toBe(true);
    expect(status.providers.anthropic).toBe(false);
  });

  it("falls back to demoAIProvider when no keys are configured", async () => {
    const res = await executeAgentCompletion({
      companyId: "co_px",
      provider: "openai",
      model: "gpt-5",
      messages: [{ role: "user", content: "Hello team" }],
    });
    expect(res.mode).toBe("demo");
    expect(res.content).toContain("Demo mode");
  });

  it("routes to OpenAI when OPENAI_API_KEY is configured", async () => {
    process.env["OPENAI_API_KEY"] = "sk-test";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "Live OpenAI response" } }],
          usage: { total_tokens: 42 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const res = await executeAgentCompletion({
      companyId: "co_px",
      agentName: "Executive Orchestrator",
      instructions: "Be concise.",
      provider: "openai",
      model: "gpt-5",
      messages: [{ role: "user", content: "Status?" }],
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(res.mode).toBe("connected");
    expect(res.providerUsed).toBe("openai");
    expect(res.content).toBe("Live OpenAI response");
    expect(res.tokens).toBe(42);
  });

  it("routes through Lovable AI Gateway when LOVABLE_API_KEY is set and direct key is absent", async () => {
    process.env["LOVABLE_API_KEY"] = "lv-test";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "Gateway response" } }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const res = await executeAgentCompletion({
      companyId: "co_px",
      provider: "google",
      model: "gemini-2.5-flash",
      messages: [{ role: "user", content: "Hi" }],
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      expect.objectContaining({ method: "POST" }),
    );
    expect(res.mode).toBe("connected");
    expect(res.providerUsed).toBe("gateway");
    expect(res.modelUsed).toBe("google/gemini-2.5-flash");
    expect(res.content).toBe("Gateway response");
  });
});
