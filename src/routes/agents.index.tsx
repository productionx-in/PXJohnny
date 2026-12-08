import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bot, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, Pill, StatusPill } from "@/components/app/ui-bits";
import { AgentFormDialog } from "@/components/agents/AgentFormDialog";
import { useScoped } from "@/lib/store/store";
import { PROVIDERS } from "@/lib/services/interfaces";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/agents/")({
  head: () => pageHead("Agents", "Configure the AI workforce: roles, models, tools and approval policies."),
  component: AgentsPage,
});

function AgentsPage() {
  const agents = useScoped("agents");
  const departments = useScoped("departments");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [provider, setProvider] = useState("all");
  const [open, setOpen] = useState(false);
  const list = useMemo(() => agents.filter((a) =>
    (status === "all" || a.status === status) && (provider === "all" || a.model.provider === provider) &&
    (a.name + a.role).toLowerCase().includes(q.toLowerCase())), [agents, q, status, provider]);

  return (
    <>
      <PageHeader eyebrow="Workforce" title="Agents" description="Specialist agents coordinated by the Executive Orchestrator." actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />New agent</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1"><Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" /><Input className="pl-8" placeholder="Search agents…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select value={status} onValueChange={setStatus}><SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All statuses</SelectItem>{["active", "idle", "paused", "draft"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
        <Select value={provider} onValueChange={setProvider}><SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All providers</SelectItem>{PROVIDERS.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent></Select>
      </div>
      {list.length === 0 ? <EmptyState icon={Bot} title="No agents match" description="Adjust the search or filters." /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => (
            <Link key={a.id} to="/agents/$agentId" params={{ agentId: a.id }} className="panel group p-4 transition-colors hover:border-primary/40">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-md border border-border bg-muted"><Bot className="size-4 text-primary" /></div>
                  <div><div className="text-sm font-medium text-foreground">{a.name}</div><div className="text-xs text-muted-foreground">{departments.find((d) => d.id === a.departmentId)?.name ?? "Unassigned"}</div></div>
                </div>
                <StatusPill value={a.status} />
              </div>
              <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{a.role}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {a.isOrchestrator && <Pill tone="primary">Orchestrator</Pill>}
                <Pill className="font-mono">{a.model.provider}/{a.model.model}</Pill>
                <Pill>{a.tools.length} tools</Pill>
                <Pill tone={a.origin === "cloud" ? "primary" : "info"}>{a.origin}</Pill>
              </div>
            </Link>
          ))}
        </div>
      )}
      <AgentFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
