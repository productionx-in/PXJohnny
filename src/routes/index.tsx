import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bot, CheckSquare, Coins, FolderKanban, Gauge, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Kpi, ModeBadge, PageHeader, Panel, StatusPill, eur, fmtDate, fmtTime } from "@/components/app/ui-bits";
import { getServerConnectionStatus } from "@/lib/services/ai.functions";
import { useAppState, useScoped } from "@/lib/store/store";
import { connection } from "@/lib/config";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => pageHead("Overview", "Agency command overview: KPIs, agent status, approvals and active projects."),
  component: Overview,
});

function Overview() {
  const agents = useScoped("agents");
  const approvals = useScoped("approvals");
  const projects = useScoped("projects");
  const tasks = useScoped("tasks");
  const activity = useScoped("activity");
  const clients = useScoped("clients");
  const usageLogs = useScoped("usageLogs");
  const dbDriver = useAppState((s) => s.dbDriver);
  const pending = approvals.filter((a) => a.state === "pending");
  const active = projects.filter((p) => p.status !== "done");
  const openTasks = tasks.filter((t) => t.status !== "done");
  const runs = agents.reduce((n, a) => n + a.runs.length, 0) + usageLogs.length;
  const totalTokens = usageLogs.reduce((sum, u) => sum + u.tokens, 0);
  const totalCost = usageLogs.reduce((sum, u) => sum + u.costEur, 0);
  const { data: status } = useQuery({
    queryKey: ["server-connection-status"],
    queryFn: () => getServerConnectionStatus(),
    staleTime: 60_000,
  });

  return (
    <>
      <PageHeader eyebrow="Production X · Command" title="Overview" description="Live state of your agency workforce, delivery tasks, and approval queue."
        actions={<><ModeBadge mode={dbDriver === "postgres" ? "cloud" : "local"} label={dbDriver === "postgres" ? "Postgres" : "SQLite"} /><Button asChild size="sm"><Link to="/command">Open AI Command</Link></Button></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Active agents" value={`${agents.filter((a) => a.status === "active").length}/${agents.length}`} hint="Including orchestrator" icon={Bot} />
        <Kpi label="Pending approvals" value={pending.length} hint={`${pending.filter((p) => p.impact === "high").length} high impact`} icon={ShieldCheck} />
        <Kpi label="Active projects" value={active.length} hint={eur(active.reduce((n, p) => n + p.budgetEur, 0)) + " budget"} icon={FolderKanban} />
        <Kpi label="Open tasks" value={openTasks.length} hint={`${tasks.filter((t) => t.status === "blocked").length} blocked`} icon={CheckSquare} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Pending approvals" className="lg:col-span-2" action={<Link to="/approvals" className="text-xs text-primary hover:underline">View queue</Link>}>
          {pending.length === 0 ? <EmptyState icon={ShieldCheck} title="Queue is clear" description="Nothing awaiting a human decision." /> : (
            <ul className="divide-y divide-border">
              {pending.slice(0, 4).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0"><div className="truncate text-sm text-foreground">{a.title}</div><div className="text-xs text-muted-foreground">{a.kind} · {agents.find((g) => g.id === a.agentId)?.name}</div></div>
                  <StatusPill value={a.impact} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Usage & cost" action={<ModeBadge mode={status?.aiMode ?? connection.ai} />}>
          <div className="space-y-3 text-sm">
            <Row k="Agent runs" v={runs} />
            <Row k="Model spend this month" v={usageLogs.length > 0 ? eur(totalCost) : "—"} />
            <Row k="Token usage" v={usageLogs.length > 0 ? totalTokens.toLocaleString() : "—"} />
            <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground"><Coins className="mb-1 size-4" />Real usage and cost are logged automatically to <code className="font-mono">usage_logs</code> as agents run.</p>
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Agent status" action={<Link to="/agents" className="text-xs text-primary hover:underline">All agents</Link>}>
          <ul className="space-y-2">
            {agents.map((a) => (
              <li key={a.id}><Link to="/agents/$agentId" params={{ agentId: a.id }} className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-accent">
                <span className="truncate text-sm">{a.name}</span><StatusPill value={a.status} /></Link></li>
            ))}
          </ul>
        </Panel>
        <Panel title="Active projects" action={<Link to="/projects" className="text-xs text-primary hover:underline">All projects</Link>}>
          {active.length === 0 ? <EmptyState icon={FolderKanban} title="No active projects" description="Create a project to start tracking delivery." /> : (
            <ul className="space-y-3">
              {active.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0"><div className="truncate text-sm">{p.name}</div><div className="text-xs text-muted-foreground">{clients.find((c) => c.id === p.clientId)?.name ?? "—"} · due {fmtDate(p.dueDate)}</div></div>
                  <StatusPill value={p.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Recent activity">
          {activity.length === 0 ? <EmptyState icon={Gauge} title="No activity" description="Actions will appear here." /> : (
            <ol className="space-y-3">
              {activity.slice(0, 6).map((e) => (
                <li key={e.id} className="border-l border-border pl-3">
                  <div className="text-sm text-foreground">{e.text}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{e.actor} · {fmtTime(e.at)}</div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </>
  );
}
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="flex justify-between"><span className="text-muted-foreground">{k}</span><span className="font-mono">{v}</span></div>;
