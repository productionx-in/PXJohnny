import { createFileRoute } from "@tanstack/react-router";
import { Activity, Bot, CheckSquare, FolderKanban, ShieldCheck } from "lucide-react";
import { Kpi, ModeBadge, PageHeader, Panel, Pill, StatusPill, eur, fmtTime } from "@/components/app/ui-bits";
import { useAppState, useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/analytics")({
  head: () => pageHead("Analytics", "Operational summaries, heartbeats, and usage logs for Production X."),
  component: AnalyticsPage,
});

const taskStates = ["todo", "in_progress", "queued_for_local_worker", "blocked", "done"] as const;

function AnalyticsPage() {
  const agents = useScoped("agents");
  const projects = useScoped("projects");
  const tasks = useScoped("tasks");
  const approvals = useScoped("approvals");
  const heartbeats = useScoped("heartbeats");
  const usageLogs = useScoped("usageLogs");
  const dbDriver = useAppState((s) => s.dbDriver);

  const runs = agents.reduce((count, agent) => count + agent.runs.length, 0) + heartbeats.length;
  const openTasks = tasks.filter((task) => task.status !== "done").length;
  const pendingApprovals = approvals.filter((approval) => approval.state === "pending").length;
  const activeProjects = projects.filter((project) => project.status !== "done").length;
  const topAgents = [...agents].sort((a, b) => b.runs.length - a.runs.length).slice(0, 5);

  const totalTokens = usageLogs.reduce((sum, u) => sum + u.tokens, 0);
  const totalCost = usageLogs.reduce((sum, u) => sum + u.costEur, 0);

  return (
    <>
      <PageHeader
        eyebrow="Insight"
        title="Analytics"
        description="Live operational telemetry, task distribution, heartbeats, and model usage."
        actions={<ModeBadge mode={dbDriver === "postgres" ? "cloud" : "local"} label={dbDriver === "postgres" ? "Postgres" : "SQLite"} />}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Agent runs" value={runs} hint={`${heartbeats.length} recorded heartbeats`} icon={Bot} />
        <Kpi label="Active projects" value={activeProjects} hint={`${projects.length} total projects`} icon={FolderKanban} />
        <Kpi label="Open tasks" value={openTasks} hint={`${tasks.filter((task) => task.status === "queued_for_local_worker").length} queued local`} icon={CheckSquare} />
        <Kpi label="Pending approvals" value={pendingApprovals} hint="Awaiting a human decision" icon={ShieldCheck} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Task distribution" action={<Pill tone="info">Live</Pill>}>
          <ul className="space-y-3">
            {taskStates.map((status) => {
              const count = tasks.filter((task) => task.status === status).length;
              return (
                <li key={status} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <StatusPill value={status} />
                    <span className="text-xs text-muted-foreground">of {tasks.length} tasks</span>
                  </div>
                  <span className="font-mono text-sm text-foreground">{count}</span>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Project portfolio" action={<Pill tone="info">Budgets</Pill>}>
          <div className="mb-3 flex items-center justify-between border-b border-border pb-3 text-sm">
            <span className="text-muted-foreground">Planned budget total</span>
            <span className="font-mono text-foreground">{eur(projects.reduce((total, project) => total + project.budgetEur, 0))}</span>
          </div>
          <ul className="space-y-3">
            {projects.map((project) => (
              <li key={project.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm text-foreground">{project.name}</p>
                  <p className="text-xs text-muted-foreground">{eur(project.budgetEur)}</p>
                </div>
                <StatusPill value={project.status} />
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Recent heartbeats" action={<Activity className="size-4 text-muted-foreground" />}>
          {heartbeats.length === 0 ? (
            <ul className="divide-y divide-border">
              {topAgents.map((agent) => (
                <li key={agent.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-foreground">{agent.name}</p>
                    <p className="text-xs text-muted-foreground">{agent.runs.length} recorded runs</p>
                  </div>
                  <StatusPill value={agent.status} />
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-border">
              {heartbeats.slice(0, 6).map((hb) => (
                <li key={hb.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-foreground">{hb.summary}</p>
                    <p className="text-xs text-muted-foreground">{hb.trigger} · {fmtTime(hb.startedAt)}</p>
                  </div>
                  <StatusPill value={hb.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Usage and cost" action={<Pill tone={usageLogs.length > 0 ? "success" : "neutral"}>{usageLogs.length > 0 ? "Tracked" : "Standby"}</Pill>}>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Logged completions</span>
              <span className="font-mono">{usageLogs.length}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Estimated spend</span>
              <span className="font-mono">{usageLogs.length > 0 ? eur(totalCost) : "—"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Tokens processed</span>
              <span className="font-mono">{usageLogs.length > 0 ? totalTokens.toLocaleString() : "—"}</span>
            </div>
            <p className="border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
              Every live AI Command, Mail Triage, and Local Worker execution records telemetry into <code className="font-mono">usage_logs</code>.
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}
