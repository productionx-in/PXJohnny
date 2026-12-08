import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bot, Eraser, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { fmtTime, ModeBadge, PageHeader, Pill } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getServerConnectionStatus, runAgentCommand } from "@/lib/services/ai.functions";
import { actions, useAppState, useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/command")({
  head: () => pageHead("AI Command", "Send a request to the Production X orchestrator or specialist agents."),
  component: CommandPage,
});

function CommandPage() {
  const agents = useScoped("agents");
  const messages = useScoped("chat");
  const companyId = useAppState((state) => state.companyId);
  const [agentId, setAgentId] = useState("ag_orch");
  const [prompt, setPrompt] = useState("");
  const [pending, setPending] = useState(false);
  const agent = agents.find((item) => item.id === agentId) ?? agents.find((item) => item.isOrchestrator) ?? agents[0];

  const { data: status } = useQuery({
    queryKey: ["server-connection-status"],
    queryFn: () => getServerConnectionStatus(),
    staleTime: 60_000,
  });

  const isAgentConnected = Boolean(
    agent && (status?.providers[agent.model.provider] || status?.lovableGateway),
  );
  const aiMode = isAgentConnected ? "connected" : "demo";

  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || !agent || pending) return;
    setPrompt("");
    setPending(true);
    actions.addChat({ role: "user", content: text, agentId: agent.id });
    try {
      const result = await runAgentCommand({
        data: {
          companyId,
          agentId: agent.id,
          agentName: agent.name,
          instructions: agent.instructions,
          brainScope: agent.brainScope,
          provider: agent.model.provider,
          model: agent.model.model,
          tier: agent.model.tier,
          temperature: agent.model.temperature,
          maxTokens: agent.model.maxTokens,
          messages: [...messages.map(({ role, content }) => ({ role, content })), { role: "user", content: text }],
        },
      });
      actions.addChat({ role: "assistant", content: result.content, agentId: agent.id });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The AI request failed.";
      toast.error(message);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Operate"
        title="AI Command"
        description={
          isAgentConnected
            ? "Connected to server-side AI provider. Requests use each agent's configured instructions and model."
            : "Safe preview mode. Add a server-side API key (OPENAI_API_KEY, ANTHROPIC_API_KEY, or GOOGLE_AI_API_KEY) to enable live model responses."
        }
        actions={
          <>
            <ModeBadge mode={aiMode} label="AI" />
            <Button
              size="icon"
              variant="ghost"
              title="Clear conversation"
              aria-label="Clear conversation"
              onClick={() => actions.clearChat()}
              disabled={messages.length === 0 || pending}
            >
              <Eraser className="size-4" />
            </Button>
          </>
        }
      />
      <section className="panel flex min-h-[min(70vh,700px)] flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-md border border-border bg-muted">
              <Sparkles className="size-4 text-primary" />
            </div>
            <div>
              <div className="text-sm font-medium">{agent?.name ?? "Executive Orchestrator"}</div>
              <div className="text-xs text-muted-foreground">
                {isAgentConnected
                  ? `Live · ${agent?.model.provider} / ${agent?.model.model}`
                  : `Demo routing preview · ${agent?.model.provider ?? "openai"} / ${agent?.model.model ?? "gpt-5"}`}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="command-agent" className="sr-only">
              Route to agent
            </label>
            <Select value={agent?.id ?? ""} onValueChange={setAgentId}>
              <SelectTrigger id="command-agent" aria-label="Choose agent" className="w-52">
                <SelectValue placeholder="Choose an agent" />
              </SelectTrigger>
              <SelectContent>
                {agents.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </header>
        <div aria-live="polite" className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center text-center">
              <div className="mb-3 flex size-11 items-center justify-center rounded-md border border-border bg-muted">
                <Bot className="size-5 text-primary" />
              </div>
              <h2 className="text-base font-medium">What should the team work on?</h2>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {isAgentConnected
                  ? "Your request will be sent securely via the server to the selected agent's configured AI model."
                  : "No server-side AI key is active yet, so requests return a transparent demo routing preview."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Pill tone={isAgentConnected ? "success" : "demo"}>
                  {isAgentConnected ? "LIVE AI" : "DEMO ONLY"}
                </Pill>
                <Pill>Server-side keys only</Pill>
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <article
                key={message.id}
                className={
                  message.role === "user"
                    ? "ml-auto max-w-3xl rounded-md border border-primary/20 bg-primary/5 p-3"
                    : "max-w-3xl rounded-md border border-border bg-muted/40 p-3"
                }
              >
                <div className="mb-1 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-foreground">
                    {message.role === "user"
                      ? "You"
                      : agents.find((item) => item.id === message.agentId)?.name ?? "Assistant"}
                  </span>
                  <time className="font-mono text-[10px] text-muted-foreground">{fmtTime(message.at)}</time>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{message.content}</p>
              </article>
            ))
          )}
          {pending && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <span className="size-2 animate-pulse rounded-full bg-primary" />
              {isAgentConnected ? "Generating model response…" : "Preparing demo response…"}
            </div>
          )}
        </div>
        <form onSubmit={send} className="border-t border-border p-4">
          <div className="flex items-end gap-2">
            <Textarea
              aria-label="Your request"
              placeholder="Describe what you need…"
              rows={2}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              disabled={!agent || pending}
              className="min-h-12 resize-y"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Send request"
              title="Send request"
              disabled={!agent || !prompt.trim() || pending}
            >
              <Send className="size-4" />
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {isAgentConnected
              ? `Live mode · ${agent?.model.provider} (${agent?.model.model}) via server function.`
              : "Demo mode · responses are placeholders until an API key is configured on the server."}
          </p>
        </form>
      </section>
    </>
  );
}
