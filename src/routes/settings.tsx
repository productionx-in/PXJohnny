import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { KeyRound, RotateCcw, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { ModeBadge, PageHeader, Panel, Pill } from "@/components/app/ui-bits";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COMPANIES } from "@/lib/store/seed";
import { resetDemoData, useAppState } from "@/lib/store/store";
import { connection } from "@/lib/config";
import { PROVIDERS } from "@/lib/services/interfaces";
import { getServerConnectionStatus, saveApiKeysServerFn } from "@/lib/services/ai.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings", "Configure API keys, storage, and workspace settings for Production X."),
  component: SettingsPage,
});

function SettingsPage() {
  const queryClient = useQueryClient();
  const companyId = useAppState((state) => state.companyId);
  const company = COMPANIES.find((item) => item.id === companyId) ?? COMPANIES[0];
  const [confirmReset, setConfirmReset] = useState(false);

  const [aiKeys, setAiKeys] = useState<Record<string, string>>({
    OLLAMA_BASE_URL: "",
    OPENAI_API_KEY: "",
    ANTHROPIC_API_KEY: "",
    GOOGLE_AI_API_KEY: "",
  });
  const [mailKeys, setMailKeys] = useState({
    GMAIL_ACCESS_TOKEN: "",
    RESEND_API_KEY: "",
    RESEND_FROM_EMAIL: "",
  });
  const [savingAi, setSavingAi] = useState(false);
  const [savingMail, setSavingMail] = useState(false);

  const { data: status } = useQuery({
    queryKey: ["server-connection-status"],
    queryFn: () => getServerConnectionStatus(),
    staleTime: 60_000,
  });

  const aiMode = status?.aiMode ?? connection.ai;
  const mailMode = status?.mail.mode ?? connection.integrations;

  const saveAiKeys = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload: Record<string, string> = {};
    for (const [k, v] of Object.entries(aiKeys)) {
      if (v.trim()) payload[k] = v.trim();
    }
    if (Object.keys(payload).length === 0) {
      toast.info("Enter at least one AI API key to save.");
      return;
    }
    setSavingAi(true);
    try {
      const res = await saveApiKeysServerFn({ data: payload });
      queryClient.setQueryData(["server-connection-status"], res.status);
      await queryClient.invalidateQueries({ queryKey: ["server-connection-status"] });
      setAiKeys({ OLLAMA_BASE_URL: "", OPENAI_API_KEY: "", ANTHROPIC_API_KEY: "", GOOGLE_AI_API_KEY: "" });
      toast.success(
        res.persistedToDisk
          ? "AI API keys saved to .env.local and activated."
          : "AI API keys activated for this server session.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save AI keys");
    } finally {
      setSavingAi(false);
    }
  };

  const disconnectKey = async (envVar: "OLLAMA_BASE_URL" | "OPENAI_API_KEY" | "ANTHROPIC_API_KEY" | "GOOGLE_AI_API_KEY" | "GMAIL_ACCESS_TOKEN" | "RESEND_API_KEY") => {
    try {
      const res = await saveApiKeysServerFn({ data: { [envVar]: "" } });
      queryClient.setQueryData(["server-connection-status"], res.status);
      await queryClient.invalidateQueries({ queryKey: ["server-connection-status"] });
      toast.success(`Cleared ${envVar}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to clear key");
    }
  };

  const saveMailKeys = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload: Record<string, string> = {};
    if (mailKeys.GMAIL_ACCESS_TOKEN.trim()) payload["GMAIL_ACCESS_TOKEN"] = mailKeys.GMAIL_ACCESS_TOKEN.trim();
    if (mailKeys.RESEND_API_KEY.trim()) payload["RESEND_API_KEY"] = mailKeys.RESEND_API_KEY.trim();
    if (mailKeys.RESEND_FROM_EMAIL.trim()) payload["RESEND_FROM_EMAIL"] = mailKeys.RESEND_FROM_EMAIL.trim();
    if (Object.keys(payload).length === 0) {
      toast.info("Enter a Gmail token or Resend API key to save.");
      return;
    }
    setSavingMail(true);
    try {
      const res = await saveApiKeysServerFn({ data: payload });
      queryClient.setQueryData(["server-connection-status"], res.status);
      await queryClient.invalidateQueries({ queryKey: ["server-connection-status"] });
      setMailKeys({ GMAIL_ACCESS_TOKEN: "", RESEND_API_KEY: "", RESEND_FROM_EMAIL: "" });
      toast.success(
        res.persistedToDisk
          ? "Mail API keys saved to .env.local and activated."
          : "Mail API keys activated for this server session.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save mail keys");
    } finally {
      setSavingMail(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Connect your AI provider keys and mail credentials, or manage local workspace storage."
        actions={
          <div className="flex items-center gap-2">
            <ModeBadge mode={aiMode} label="AI" />
            <ModeBadge mode={mailMode} label="Mail" />
          </div>
        }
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
        <Panel title="Runtime & data storage" action={<ModeBadge mode={status?.dbDriver === "postgres" ? "cloud" : "local"} label={status?.dbDriver === "postgres" ? "Postgres" : "SQLite"} />}>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Runtime mode</dt>
              <dd><Pill tone={status?.runtimeMode === "cloud" ? "primary" : "info"}>{status?.runtimeMode ?? "local"}</Pill></dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Database driver</dt>
              <dd className="font-mono text-xs text-foreground">{status?.dbDriver ?? "sqlite"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Local skills (~/.claude/skills)</dt>
              <dd className="font-mono text-xs text-foreground">{status?.localContext.skillsCount ?? 0} detected</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Company brain (./company-brain)</dt>
              <dd className="font-mono text-xs text-foreground">{status?.localContext.brainFilesCount ?? 0} files</dd>
            </div>
          </dl>
          <div className="mt-4 rounded-md border border-border bg-muted/40 p-3">
            <div className="text-sm font-medium text-foreground">
              {status?.runtimeMode === "cloud" ? "Cloud Mode (Vercel + Postgres)" : "Local Mode (SQLite + Claude CLI)"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Set <code className="font-mono">DATABASE_URL=file:./local.db</code> locally or a Postgres URL in cloud. Run <code className="font-mono">npm run worker</code> to process <code className="font-mono">queued_for_local_worker</code> tasks.
            </p>
          </div>
        </Panel>
        <Panel title="AI providers" action={<ModeBadge mode={aiMode} />}>
          <form onSubmit={(e) => void saveAiKeys(e)} className="space-y-4">
            <ul className="divide-y divide-border">
              {PROVIDERS.map((provider) => {
                const isConnected = Boolean(status?.providers[provider.id] || status?.lovableGateway);
                const envKey = provider.envVar as "OLLAMA_BASE_URL" | "OPENAI_API_KEY" | "ANTHROPIC_API_KEY" | "GOOGLE_AI_API_KEY";
                const isLocalCli = provider.id === "claude-cli";
                return (
                  <li key={provider.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-foreground">{provider.label}</p>
                        <p className="font-mono text-xs text-muted-foreground">{provider.envVar}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Pill tone={isConnected ? "success" : "neutral"} dot>
                          {isConnected ? (isLocalCli ? "Local Ready" : "Connected") : "Not connected"}
                        </Pill>
                        {!isLocalCli && status?.providers[provider.id] && (
                          <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => void disconnectKey(envKey)}>
                            Clear
                          </Button>
                        )}
                      </div>
                    </div>
                    {!isLocalCli && (
                      <Input
                        type={provider.id === "ollama" ? "text" : "password"}
                        autoComplete="off"
                        aria-label={`${provider.label} configuration`}
                        placeholder={
                          provider.id === "ollama"
                            ? "http://localhost:11434/v1"
                            : isConnected
                              ? "•••••••• (enter new key to replace)"
                              : `Paste ${provider.envVar}`
                        }
                        value={aiKeys[envKey] ?? ""}
                        onChange={(e) => setAiKeys((prev) => ({ ...prev, [envKey]: e.target.value }))}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">
                Saved server-side in <code className="font-mono">.env.local</code>.
              </p>
              <Button type="submit" size="sm" disabled={savingAi}>
                <KeyRound className="size-3.5" />
                {savingAi ? "Saving…" : "Save AI keys"}
              </Button>
            </div>
          </form>
        </Panel>
        <Panel title="Mail & outbound APIs" action={<ModeBadge mode={mailMode} />}>
          <form onSubmit={(e) => void saveMailKeys(e)} className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-foreground">Gmail Inbox Sync & Send</p>
                  <p className="font-mono text-xs text-muted-foreground">GMAIL_ACCESS_TOKEN</p>
                </div>
                <div className="flex items-center gap-2">
                  <Pill tone={status?.mail.gmail ? "success" : "neutral"} dot>
                    {status?.mail.gmail ? "Connected" : "Not connected"}
                  </Pill>
                  {status?.mail.gmail && (
                    <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => void disconnectKey("GMAIL_ACCESS_TOKEN")}>
                      Clear
                    </Button>
                  )}
                </div>
              </div>
              <Input
                type="password"
                autoComplete="off"
                aria-label="Gmail OAuth access token"
                placeholder={status?.mail.gmail ? "•••••••• (enter new token to replace)" : "Paste Gmail OAuth access token"}
                value={mailKeys.GMAIL_ACCESS_TOKEN}
                onChange={(e) => setMailKeys((prev) => ({ ...prev, GMAIL_ACCESS_TOKEN: e.target.value }))}
              />
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-foreground">Resend Outbound Email</p>
                  <p className="font-mono text-xs text-muted-foreground">RESEND_API_KEY</p>
                </div>
                <div className="flex items-center gap-2">
                  <Pill tone={status?.mail.resend ? "success" : "neutral"} dot>
                    {status?.mail.resend ? "Connected" : "Not connected"}
                  </Pill>
                  {status?.mail.resend && (
                    <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => void disconnectKey("RESEND_API_KEY")}>
                      Clear
                    </Button>
                  )}
                </div>
              </div>
              <Input
                type="password"
                autoComplete="off"
                aria-label="Resend API key"
                placeholder={status?.mail.resend ? "•••••••• (enter new key to replace)" : "Paste RESEND_API_KEY"}
                value={mailKeys.RESEND_API_KEY}
                onChange={(e) => setMailKeys((prev) => ({ ...prev, RESEND_API_KEY: e.target.value }))}
              />
              <div className="space-y-1 pt-1">
                <Label htmlFor="resend-from" className="text-xs text-muted-foreground">Sender address (RESEND_FROM_EMAIL)</Label>
                <Input
                  id="resend-from"
                  type="text"
                  placeholder="Production X <hello@yourdomain.com>"
                  value={mailKeys.RESEND_FROM_EMAIL}
                  onChange={(e) => setMailKeys((prev) => ({ ...prev, RESEND_FROM_EMAIL: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">
                Approved replies dispatch automatically when connected.
              </p>
              <Button type="submit" size="sm" disabled={savingMail}>
                <KeyRound className="size-3.5" />
                {savingMail ? "Saving…" : "Save mail keys"}
              </Button>
            </div>
          </form>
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
