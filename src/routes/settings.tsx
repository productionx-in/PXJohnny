import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
import { getServerConnectionStatus } from "@/lib/services/ai.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings", "Review workspace, storage and provider connection status for Production X."),
  component: SettingsPage,
});

function SettingsPage() {
  const companyId = useAppState((state) => state.companyId);
  const company = COMPANIES.find((item) => item.id === companyId) ?? COMPANIES[0];
  const [confirmReset, setConfirmReset] = useState(false);

  const { data: status } = useQuery({
    queryKey: ["server-connection-status"],
    queryFn: () => getServerConnectionStatus(),
    staleTime: 60_000,
  });

  const aiMode = status?.aiMode ?? connection.ai;

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Review the active workspace, server-side AI provider status, and storage configuration."
        actions={<ModeBadge mode={aiMode} label="AI" />}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Company workspace" action={<Settings2 className="size-4 text-muted-foreground" />}>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Current company</dt>
              <dd className="text-right font-medium text-foreground">{company?.name ?? "Production X"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Group</dt>
              <dd className="text-right text-foreground">{company?.group ?? "INFYN Group"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Workspace ID</dt>
              <dd className="font-mono text-xs text-foreground">{companyId}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Additional workspaces</dt>
              <dd><Pill>Coming later</Pill></dd>
            </div>
          </dl>
        </Panel>
        <Panel title="Data storage" action={<ModeBadge mode={connection.data} />}>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Workspace records (clients, projects, tasks, approvals) currently persist in browser storage.
            {status?.supabaseConfigured
              ? " Supabase client/auth is configured; add your database tables in Supabase to enable remote persistence."
              : " Connect Supabase env vars to enable remote persistence."}
          </p>
          <div className="mt-4 rounded-md border border-border bg-muted/40 p-3">
            <div className="text-sm font-medium text-foreground">
              {status?.supabaseConfigured ? "Auth ready · Local data store" : "Local demo mode"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Clients, projects, tasks, approvals, automation settings and conversation history remain local to this browser until database tables are provisioned.
            </p>
          </div>
        </Panel>
        <Panel title="AI providers" action={<ModeBadge mode={aiMode} />}>
          <ul className="divide-y divide-border">
            {PROVIDERS.map((provider) => {
              const directConnected = Boolean(status?.providers[provider.id]);
              const gatewayConnected = Boolean(status?.lovableGateway);
              const isConnected = directConnected || gatewayConnected;
              return (
                <li key={provider.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium text-foreground">{provider.label}</p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      {provider.envVar} · server-side secret
                    </p>
                  </div>
                  <Pill tone={isConnected ? "success" : "neutral"} dot>
                    {isConnected ? "Connected" : "Not connected"}
                  </Pill>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
            {aiMode === "connected"
              ? "Server-side AI credentials are active. Keys are read only on the server and never sent to the browser."
              : "Set OPENAI_API_KEY, ANTHROPIC_API_KEY, or GOOGLE_AI_API_KEY in your server environment to enable live AI."}
          </p>
        </Panel>
        <Panel title="Mail & outbound APIs" action={<ModeBadge mode={status?.mail.mode ?? connection.integrations} />}>
          <ul className="divide-y divide-border">
            <li className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
              <div>
                <p className="text-sm font-medium text-foreground">Gmail Inbox Sync & Send</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">GMAIL_ACCESS_TOKEN · server-side secret</p>
              </div>
              <Pill tone={status?.mail.gmail ? "success" : "neutral"} dot>
                {status?.mail.gmail ? "Connected" : "Not connected"}
              </Pill>
            </li>
            <li className="flex flex-wrap items-center justify-between gap-2 py-3 last:pb-0">
              <div>
                <p className="text-sm font-medium text-foreground">Resend Outbound Email</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">RESEND_API_KEY · RESEND_FROM_EMAIL</p>
              </div>
              <Pill tone={status?.mail.resend ? "success" : "neutral"} dot>
                {status?.mail.resend ? "Connected" : "Not connected"}
              </Pill>
            </li>
          </ul>
          <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
            Mail sync pulls inbound leads into Inbox; approved replies dispatch automatically when Gmail or Resend is configured.
          </p>
        </Panel>
      </div>
      <section className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
        <div>
          <h2 className="text-sm font-medium text-foreground">Reset local demo data</h2>
          <p className="mt-1 text-xs text-muted-foreground">Restore the original sample records and clear local edits for this workspace.</p>
        </div>
        <Button variant="outline" onClick={() => setConfirmReset(true)}>
          <RotateCcw className="size-4" />
          Reset demo data
        </Button>
      </section>
      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset demo data?</AlertDialogTitle>
            <AlertDialogDescription>
              All local changes in this browser will be replaced with the original sample workspace records. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my changes</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                resetDemoData();
                setConfirmReset(false);
                toast.success("Demo data restored");
              }}
            >
              Reset data
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
