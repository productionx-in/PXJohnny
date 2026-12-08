import type { ModelTier, ProviderId } from "@/lib/domain/types";

export interface ProviderRoute {
  provider: ProviderId;
  model: string;
  tier: ModelTier;
}

const TIER_MODELS: Record<ProviderId, Record<ModelTier, string>> = {
  "claude-cli": {
    fast: "claude-haiku-4",
    balanced: "claude-sonnet-4",
    heavy: "claude-opus-4",
  },
  ollama: {
    fast: "llama3.2:latest",
    balanced: "qwen2.5-coder:32b",
    heavy: "llama3.3:70b",
  },
  anthropic: {
    fast: "claude-haiku-4",
    balanced: "claude-sonnet-4",
    heavy: "claude-opus-4",
  },
  openai: {
    fast: "gpt-5-mini",
    balanced: "gpt-5",
    heavy: "gpt-5",
  },
  google: {
    fast: "gemini-2.5-flash",
    balanced: "gemini-2.5-pro",
    heavy: "gemini-2.5-pro",
  },
};

/**
 * Resolves the effective provider and model for an agent based on its configured tier
 * (`fast`, `balanced`, `heavy`) and optional `AI_DEFAULT_PROVIDER` override (e.g. `ollama` on a workstation).
 */
export function resolveProviderRoute(opts: {
  provider: ProviderId;
  model: string;
  tier?: ModelTier | undefined;
  defaultOverride?: ProviderId | undefined;
}): ProviderRoute {
  const provider = opts.defaultOverride ?? opts.provider;
  const tier = opts.tier ?? "balanced";
  const model = opts.defaultOverride ? TIER_MODELS[provider][tier] : opts.model || TIER_MODELS[provider][tier];
  return { provider, model, tier };
}

export function getOllamaBaseUrl(envUrl?: string): string {
  const raw = envUrl?.trim();
  const base = raw ? raw.replace(/\/+$/, "") : "http://localhost:11434";
  return base.endsWith("/v1") ? base : `${base}/v1`;
}
