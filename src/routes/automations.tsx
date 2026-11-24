import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Clock3, Plus, Workflow } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, fmtTime, ModeBadge, PageHeader, Pill } from "@/components/app/ui-bits";
import { FormDialog, type Field } from "@/components/app/FormDialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { Automation } from "@/lib/domain/types";
import { actions, useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/automations")({
  head: () => pageHead("Automations", "Review and control scheduled and event-based agency workflows."),
  component: AutomationsPage,
});

function AutomationsPage() {
  const automations = useScoped("automations");
  const agents = useScoped("agents");
  const [open, setOpen] = useState(false);
  const fields: Field[] = [
    { name: "name", label: "Automation name", required: true },
    { name: "trigger", label: "Trigger", required: true },
    { name: "agentId", label: "Agent", type: "select", required: true, options: agents.map((agent) => ({ value: agent.id, label: agent.name })) },
  ];

  const createAutomation = (values: Record<string, string>) => {
    const name = values["name"] ?? "";
    actions.create("automations", { name, trigger: values["trigger"] ?? "", agentId: values["agentId"] ?? "", enabled: true }, `automation ${name}`);
    toast.success("Automation added in demo mode");
  };

  const toggle = (automation: Automation, enabled: boolean) => {
    actions.update("automations", automation.id, { enabled }, `${enabled ? "Enabled" : "Disabled"} automation ${automation.name}`);
    toast.success(`Automation ${enabled ? "enabled" : "paused"}`);
  };

  return (
    <>
      <PageHeader eyebrow="Workforce" title="Automations" description="Inspect triggers and pause or resume demo workflows. No external services run." actions={<><ModeBadge mode="demo" label="Workflows" /><Button size="sm" onClick={() => setOpen(true)} disabled={agents.length === 0}><Plus className="size-4" />Add automation</Button></>} />
      {automations.length === 0 ? <EmptyState icon={Workflow} title="No automations yet" description="Create a workflow to document a trigger and its responsible agent." action={<Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />Add automation</Button>} /> : (
        <ul className="divide-y divide-border border-y border-border">{automations.map((automation) => (
          <li key={automation.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="flex min-w-0 items-start gap-3"><div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted"><Workflow className="size-4 text-primary" /></div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-medium text-foreground">{automation.name}</h2><Pill tone={automation.enabled ? "success" : "neutral"} dot>{automation.enabled ? "Enabled" : "Paused"}</Pill></div><p className="mt-1 text-sm text-muted-foreground">{automation.trigger}</p><p className="mt-1 text-xs text-muted-foreground">Agent · {agents.find((agent) => agent.id === automation.agentId)?.name ?? "Unassigned"}</p>{automation.lastRun && <p className="mt-2 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground"><Clock3 className="size-3" />Last demo run · {fmtTime(automation.lastRun)}</p>}</div></div>
            <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{automation.enabled ? "On" : "Off"}</span><Switch aria-label={`${automation.enabled ? "Pause" : "Enable"} ${automation.name}`} checked={automation.enabled} onCheckedChange={(enabled) => toggle(automation, enabled)} /></div>
          </li>
        ))}</ul>
      )}
      <FormDialog open={open} onOpenChange={setOpen} title="Add automation" description="This saves a local workflow record only. No trigger will execute." fields={fields} initial={{ name: "", trigger: "", agentId: agents[0]?.id ?? "" }} onSubmit={createAutomation} submitLabel="Add automation" />
    </>
  );
}