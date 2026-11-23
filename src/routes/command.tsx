import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bot, Eraser, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { ModeBadge, PageHeader, Pill } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { demoAIProvider } from "@/lib/services/demo-ai";
import { actions, useAppState, useScoped } from "@/lib/store/store";
import { fmtTime } from "@/components/app/ui-bits";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/command")({
  head: () => pageHead("AI Command", "Send a request to the clearly labelled Production X demo orchestrator."),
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

  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || !agent || pending) return;
    setPrompt("");
    setPending(true);
    actions.addChat({ role: "user", content: text, agentId: agent.id });
    try {
      const result = await demoAIProvider.complete({
        companyId,
        agentId: agent.id,
        provider: agent.model.provider,
        model: agent.model.model,
        messages: [...messages.map(({ role, content }) => ({ role, content })), { role: "user", content: text }],
      });
      actions.addChat({ role: "assistant", content: result.content, agentId: agent.id });
    } catch {
      toast.error("The demo response could not be created. Your request remains in the conversation.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Operate" title="AI Command" description="A safe preview of the agency command flow. No model is called and no action is executed." actions={<><ModeBadge mode="demo" label="AI" /><Button size="icon" variant="ghost" title="Clear conversation" aria-label="Clear conversation" onClick={() => actions.clearChat()} disabled={messages.length === 0 || pending}><Eraser className="size-4" /></Button></>} />
      <section className="panel flex min-h-[min(70vh,700px)] flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3"><div className="flex items-center gap-2"><div className="flex size-8 items-center justify-center rounded-md border border-border bg-muted"><Sparkles className="size-4 text-primary" /></div><div><div className="text-sm font-medium">Executive Orchestrator</div><div className="text-xs text-muted-foreground">Demo routing preview · no provider connected</div></div></div><div className="flex items-center gap-2"><label htmlFor="command-agent" className="sr-only">Route to agent</label><Select value={agent?.id ?? ""} onValueChange={setAgentId}><SelectTrigger id="command-agent" aria-label="Choose agent" className="w-52"><SelectValue placeholder="Choose an agent" /></SelectTrigger><SelectContent>{agents.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div></header>
        <div aria-live="polite" className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 ? <div className="flex min-h-64 flex-col items-center justify-center text-center"><div className="mb-3 flex size-11 items-center justify-center rounded-md border border-border bg-muted"><Bot className="size-5 text-primary" /></div><h2 className="text-base font-medium">What should the team work on?</h2><p className="mt-1 max-w-md text-sm text-muted-foreground">Your request will be echoed in a demo routing response. It will not be sent to an AI provider or connected service.</p><div className="mt-4 flex flex-wrap justify-center gap-2"><Pill tone="demo">DEMO ONLY</Pill><Pill>Local conversation history</Pill></div></div> : messages.map((message) => (
            <article key={message.id} className={message.role === "user" ? "ml-auto max-w-3xl rounded-md border border-primary/20 bg-primary/5 p-3" : "max-w-3xl rounded-md border border-border bg-muted/40 p-3"}>
              <div className="mb-1 flex items-center justify-between gap-3"><span className="text-xs font-medium text-foreground">{message.role === "user" ? "You" : agents.find((item) => item.id === message.agentId)?.name ?? "Demo assistant"}</span><time className="font-mono text-[10px] text-muted-foreground">{fmtTime(message.at)}</time></div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{message.content}</p>
            </article>
          ))}
          {pending && <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><span className="size-2 animate-pulse rounded-full bg-primary" />Preparing demo response…</div>}
        </div>
        <form onSubmit={send} className="border-t border-border p-4"><div className="flex items-end gap-2"><Textarea aria-label="Your request" placeholder="Describe what you need…" rows={2} value={prompt} onChange={(event) => setPrompt(event.target.value)} disabled={!agent || pending} className="min-h-12 resize-y" /><Button type="submit" size="icon" aria-label="Send request" title="Send request" disabled={!agent || !prompt.trim() || pending}><Send className="size-4" /></Button></div><p className="mt-2 text-xs text-muted-foreground">Demo mode · responses are placeholders, not generated by a model.</p></form>
      </section>
    </>
  );
}