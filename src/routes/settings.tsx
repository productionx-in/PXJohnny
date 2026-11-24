import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { ModeBadge, PageHeader, Panel, Pill } from "@/components/app/ui-bits";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { COMPANIES } from "@/lib/store/seed";
import { resetDemoData, useAppState } from "@/lib/store/store";
import { connection } from "@/lib/config";
import { PROVIDERS } from "@/lib/services/interfaces";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings", "Review workspace, storage and provider connection status for Production X."),
  component: SettingsPage,
});

function SettingsPage() {
  const companyId = useAppState((state) => state.companyId);
  const company = COMPANIES.find((item) => item.id === companyId) ?? COMPANIES[0];
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <>
      <PageHeader eyebrow="Workspace" title="Settings" description="Review the active workspace and current demo connection state." actions={<ModeBadge mode="demo" label="Configuration" />} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Company workspace" action={<Settings2 className="size-4 text-muted-foreground" />}>
          <dl className="space-y-3 text-sm"><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Current company</dt><dd className="text-right font-medium text-foreground">{company?.name ?? "Production X"}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Group</dt><dd className="text-right text-foreground">{company?.group ?? "INFYN Group"}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Workspace ID</dt><dd className="font-mono text-xs text-foreground">{companyId}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Additional workspaces</dt><dd><Pill>Coming later</Pill></dd></div></dl>
        </Panel>
        <Panel title="Data storage" action={<ModeBadge mode={connection.data} />}>
          <p className="text-sm leading-relaxed text-muted-foreground">The current workspace uses demo records saved in this browser. There is no connected remote database, and clearing site data may remove local changes.</p><div className="mt-4 rounded-md border border-border bg-muted/40 p-3"><div className="text-sm font-medium text-foreground">Local demo mode</div><p className="mt-1 text-xs text-muted-foreground">Clients, projects, tasks, approvals, automation settings and conversation history remain local to this browser.</p></div>
        </Panel>
        <Panel title="AI providers" action={<ModeBadge mode={connection.ai} />}>
          <ul className="divide-y divide-border">{PROVIDERS.map((provider) => <li key={provider.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"><div><p className="text-sm font-medium text-foreground">{provider.label}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{provider.envVar} · server-side secret placeholder</p></div><Pill tone="neutral">Not connected</Pill></li>)}</ul>
          <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">AI Command uses a transparent placeholder response. No provider credentials are read or sent from the browser.</p>
        </Panel>
        <Panel title="Connected services" action={<ModeBadge mode={connection.integrations} />}>
          <div className="flex items-center justify-between gap-3"><div><p className="text-sm font-medium text-foreground">External integrations</p><p className="mt-1 text-xs text-muted-foreground">CRM, email, calendar and file storage are not connected.</p></div><Pill tone="neutral">Demo only</Pill></div>
        </Panel>
      </div>
      <section className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5"><div><h2 className="text-sm font-medium text-foreground">Reset local demo data</h2><p className="mt-1 text-xs text-muted-foreground">Restore the original sample records and clear local edits for this workspace.</p></div><Button variant="outline" onClick={() => setConfirmReset(true)}><RotateCcw className="size-4" />Reset demo data</Button></section>
      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Reset demo data?</AlertDialogTitle><AlertDialogDescription>All local changes in this browser will be replaced with the original sample workspace records. This cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Keep my changes</AlertDialogCancel><AlertDialogAction onClick={() => { resetDemoData(); setConfirmReset(false); toast.success("Demo data restored"); }}>Reset data</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </>
  );
}