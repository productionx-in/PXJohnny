import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Bot, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ModeBadge, PageHeader, Panel, Pill, StatusPill, fmtTime } from "@/components/app/ui-bits";
import { AgentFormDialog, POLICY_LABEL } from "@/components/agents/AgentFormDialog";
import { getServerConnectionStatus } from "@/lib/services/ai.functions";
import { actions, useScoped } from "@/lib/store/store";
import { PROVIDERS } from "@/lib/services/interfaces";
import { connection } from "@/lib/config";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/agents/$agentId")({
  head: () => pageHead("Agent", "Agent configuration, permissions and run history."),
  component: AgentDetail,
});

function AgentDetail() {
  const { agentId } = Route.useParams();
  const agent = useScoped("agents").find((a) => a.id === agentId);
  const dept = useScoped("departments").find((d) => d.id === agent?.departmentId);
  const [edit, setEdit] = useState(false);
  const nav = useNavigate();
  const { data: status } = useQuery({
    queryKey: ["server-connection-status"],
    queryFn: () => getServerConnectionStatus(),
    staleTime: 60_000,
  });
  if (!agent) return <EmptyState icon={Bot} title="Agent not found" description="It may belong to another workspace or was deleted." action={<Button asChild size="sm" variant="outline"><Link to="/agents">Back to agents</Link></Button>} />;
  const prov = PROVIDERS.find((p) => p.id === agent.model.provider);
  const providerConnected = Boolean(status?.providers[agent.model.provider] || status?.lovableGateway);

  return (
    <>
      <Link to="/agents" className="mb-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3" />Agents</Link>
      <PageHeader eyebrow={dept?.name ?? "Agent"} title={agent.name} description={agent.role}
        actions={<>
          <StatusPill value={agent.status} />
          <Button size="sm" variant="outline" onClick={() => actions.update("agents", agent.id, { status: agent.status === "paused" ? "active" : "paused" }, `${agent.status === "paused" ? "Resumed" : "Paused"} ${agent.name}`)}>{agent.status === "paused" ? "Resume" : "Pause"}</Button>
          <Button size="sm" variant="outline" onClick={() => setEdit(true)}><Pencil className="size-3.5" />Edit</Button>
          {!agent.isOrchestrator && <Button size="sm" variant="ghost" onClick={() => { actions.remove("agents", agent.id, `agent ${agent.name}`); nav({ to: "/agents" }); }}><Trash2 className="size-3.5" /></Button>}
        </>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Instructions" className="lg:col-span-2"><p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{agent.instructions || "No instructions yet."}</p></Panel>
        <Panel title="Model configuration" action={<ModeBadge mode={providerConnected ? "connected" : connection.ai} />}>
          <dl className="space-y-2 text-sm">
            <D k="Provider" v={prov?.label} /><D k="Model" v={<span className="font-mono">{agent.model.model}</span>} />
            <D k="Temperature" v={agent.model.temperature} /><D k="Max tokens" v={agent.model.maxTokens} />
            <D k="Key (server secret)" v={<span className="font-mono text-xs">{prov?.envVar}</span>} />
          </dl>
        </Panel>
        <Panel title="Permitted tools"><div className="flex flex-wrap gap-1.5">{agent.tools.length ? agent.tools.map((t) => <Pill key={t} className="font-mono">{t}</Pill>) : <span className="text-sm text-muted-foreground">No tools permitted.</span>}</div><p className="mt-3 text-xs text-muted-foreground">Tools are declarations only — no integrations are connected.</p></Panel>
        <Panel title="Knowledge scope"><div className="flex flex-wrap gap-1.5">{agent.knowledgeScope.map((t) => <Pill key={t} tone="info">{t}</Pill>)}</div></Panel>
        <Panel title="Approval policy"><div className="text-sm text-foreground">{POLICY_LABEL[agent.approvalPolicy]}</div><p className="mt-1 text-xs text-muted-foreground">Actions matching this policy are routed to the Approvals queue.</p></Panel>
        <Panel title="Run history" className="lg:col-span-3" action={<Pill tone="demo">Demo history</Pill>}>
          {agent.runs.length === 0 ? <EmptyState icon={Bot} title="No runs yet" description="Runs appear once the agent is executed by a connected provider." /> : (
            <Table>
              <TableHeader><TableRow><TableHead>Started</TableHead><TableHead>Summary</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Duration</TableHead><TableHead className="text-right">Tokens</TableHead></TableRow></TableHeader>
              <TableBody>{agent.runs.map((r) => (
                <TableRow key={r.id}><TableCell className="font-mono text-xs">{fmtTime(r.startedAt)}</TableCell><TableCell>{r.summary}</TableCell><TableCell><StatusPill value={r.status} /></TableCell><TableCell className="text-right font-mono text-xs">{r.durationSec}s</TableCell><TableCell className="text-right font-mono text-xs">{r.tokens.toLocaleString()}</TableCell></TableRow>
              ))}</TableBody>
            </Table>
          )}
        </Panel>
      </div>
      <AgentFormDialog open={edit} onOpenChange={setEdit} agent={agent} />
    </>
  );
}
const D = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="flex justify-between gap-2"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>;
