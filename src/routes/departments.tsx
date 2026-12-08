import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, Users } from "lucide-react";
import { EmptyState, PageHeader, Pill, StatusPill } from "@/components/app/ui-bits";
import { useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/departments")({
  head: () => pageHead("Departments", "Explore Production X departments, leads and assigned agents."),
  component: DepartmentsPage,
});

function DepartmentsPage() {
  const departments = useScoped("departments");
  const agents = useScoped("agents");

  return (
    <>
      <PageHeader eyebrow="Workforce" title="Departments" description="Specialist groups coordinated through the Executive Orchestrator." actions={<Pill tone="info">Active workspace</Pill>} />
      {departments.length === 0 ? <EmptyState icon={Building2} title="No departments" description="Department records will appear for the selected company." /> : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{departments.map((department) => {
        const roster = agents.filter((agent) => agent.departmentId === department.id);
        return <section key={department.id} className="rounded-md border border-border bg-card p-4"><div className="flex items-start justify-between gap-3"><div className="flex size-9 items-center justify-center rounded-md border border-border bg-muted"><Building2 className="size-4 text-primary" /></div><Pill>{roster.length} {roster.length === 1 ? "agent" : "agents"}</Pill></div><h2 className="mt-4 text-base font-medium text-foreground">{department.name}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{department.description}</p><div className="mt-4 border-t border-border pt-3"><p className="eyebrow mb-2">Lead · {department.lead}</p>{roster.length ? <ul className="space-y-2">{roster.map((agent) => <li key={agent.id} className="flex items-center justify-between gap-2"><Link to="/agents/$agentId" params={{ agentId: agent.id }} className="flex min-w-0 items-center gap-2 text-sm text-foreground hover:text-primary"><Users className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{agent.name}</span></Link><StatusPill value={agent.status} /></li>)}</ul> : <p className="text-xs text-muted-foreground">No agents assigned.</p>}</div></section>;
      })}</div>}
    </>
  );
}