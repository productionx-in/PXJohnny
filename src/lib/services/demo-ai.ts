import type { AIProvider } from "./interfaces";

/** Demo provider: does NOT call any model. Returns a transparent placeholder so nothing is mistaken for real AI output. */
export const demoAIProvider: AIProvider = {
  async complete(req) {
    await new Promise((r) => setTimeout(r, 700));
    const last = req.messages[req.messages.length - 1]?.content ?? "";
    return {
      mode: "demo",
      content: `[Demo mode — no AI model was called]\n\nYour request was received: "${last.slice(0, 160)}"\n\nRouting preview: ${req.provider} / ${req.model}. When connected, this request would be sent to the Executive Orchestrator via a server function, which delegates to specialist agents and queues any external actions in Approvals.`,
    };
  },
};
