import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bot, Inbox, MailPlus, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, fmtTime, ModeBadge, PageHeader, Pill, StatusPill } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { MailItem } from "@/lib/domain/types";
import { getServerConnectionStatus } from "@/lib/services/ai.functions";
import { syncInboxServerFn, triageLeadEmailServerFn } from "@/lib/services/mail.functions";
import { actions, useAppState, useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/inbox")({
  head: () => pageHead("Inbox", "Sync inbound client emails and run agent triage from lead mail to approval."),
  component: InboxPage,
});

function InboxPage() {
  const mails = useScoped("mails");
  const agents = useScoped("agents");
  const companyId = useAppState((s) => s.companyId);
  const [agentId, setAgentId] = useState("ag_sales");
  const [syncing, setSyncing] = useState(false);
  const [triagingId, setTriagingId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [fromName, setFromName] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const { data: status } = useQuery({
    queryKey: ["server-connection-status"],
    queryFn: () => getServerConnectionStatus(),
    staleTime: 60_000,
  });

  const agent = agents.find((a) => a.id === agentId) ?? agents.find((a) => a.id === "ag_sales") ?? agents[0];
  const mailMode = status?.mail.gmail ? "connected" : "demo";
  const unreadCount = mails.filter((m) => m.status === "unread").length;

  const syncInbox = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await syncInboxServerFn({ data: { maxResults: 10 } });
      const added = actions.ingestMails(
        res.messages.map((m) => ({
          origin: res.mode,
          externalId: m.externalId,
          fromName: m.fromName,
          fromEmail: m.fromEmail,
          subject: m.subject,
          body: m.body,
          receivedAt: m.receivedAt,
        })),
      );
      if (added.length > 0) {
        toast.success(`Synced ${added.length} email${added.length === 1 ? "" : "s"} (${res.mode === "connected" ? "Gmail" : "sample"})`);
      } else {
        toast.info("Inbox is already up to date");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to sync inbox");
    } finally {
      setSyncing(false);
    }
  };

  const triageMail = async (mail: MailItem) => {
    if (!agent || triagingId) return;
    setTriagingId(mail.id);
    try {
      const result = await triageLeadEmailServerFn({
        data: {
          companyId,
          agentName: agent.name,
          instructions: agent.instructions,
          provider: agent.model.provider,
          model: agent.model.model,
          temperature: agent.model.temperature,
          maxTokens: agent.model.maxTokens,
          mail: {
            fromName: mail.fromName,
            fromEmail: mail.fromEmail,
            subject: mail.subject,
            body: mail.body,
          },
        },
      });
      const created = actions.recordMailTriage({
        mailId: mail.id,
        agentId: agent.id,
        agentName: agent.name,
        origin: result.mode,
        clientName: result.clientName,
        industry: result.industry,
        projectName: result.projectName,
        budgetEur: result.budgetEur,
        summary: result.summary,
        tasks: result.tasks,
        draftReply: result.draftReply,
      });
      if (created) {
        toast.success(`Triaged by ${agent.name}: created "${created.project.name}" & queued reply for approval`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Agent triage failed");
    } finally {
      setTriagingId(null);
    }
  };

  const addManualMail = (event: React.FormEvent) => {
    event.preventDefault();
    if (!fromName.trim() || !fromEmail.trim() || !subject.trim() || !body.trim()) return;
    actions.ingestMails([
      {
        origin: "connected",
        externalId: `manual_${Date.now()}`,
        fromName: fromName.trim(),
        fromEmail: fromEmail.trim(),
        subject: subject.trim(),
        body: body.trim(),
        receivedAt: new Date().toISOString(),
      },
    ]);
    setComposeOpen(false);
    setFromName("");
    setFromEmail("");
    setSubject("");
    setBody("");
    toast.success("Inbound email added to Inbox");
  };

  return (
    <>
      <PageHeader
        eyebrow="Operate"
        title="Mail Inbox"
        description={
          status?.mail.gmail
            ? "Connected to Gmail. Sync inbound leads, let agents scope the client & project, and approve replies before sending."
            : "Sync sample leads or paste a real client email to run the end-to-end agent triage → project → approval pipeline."
        }
        actions={
          <>
            <ModeBadge mode={mailMode} label="Mail" />
            <Button size="sm" variant="outline" onClick={() => setComposeOpen(true)}>
              <MailPlus className="size-4" />
              Add lead email
            </Button>
            <Button size="sm" onClick={() => void syncInbox()} disabled={syncing}>
              <RefreshCw className={`size-4 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing…" : "Sync mail"}
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Bot className="size-4 text-primary" />
          <span>Triage agent:</span>
          <Select value={agent?.id ?? ""} onValueChange={setAgentId}>
            <SelectTrigger aria-label="Choose triage agent" className="h-8 w-52">
              <SelectValue placeholder="Choose agent" />
            </SelectTrigger>
            <SelectContent>
              {agents.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Pill tone={unreadCount > 0 ? "primary" : "neutral"}>{unreadCount} unread</Pill>
          <span>{mails.length} total</span>
        </div>
      </div>

      {mails.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Inbox is empty"
          description="Sync mail from your connected inbox or add a lead email to start the agent pipeline."
          action={
            <Button size="sm" onClick={() => void syncInbox()}>
              <RefreshCw className="size-4" />
              Sync mail
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {mails.map((mail) => {
            const busy = triagingId === mail.id;
            return (
              <li key={mail.id} className="rounded-md border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-medium text-foreground">{mail.subject}</h2>
                      <StatusPill value={mail.status} />
                      <Pill tone={mail.origin === "connected" ? "success" : "demo"}>
                        {mail.origin === "connected" ? "Live" : "Demo"}
                      </Pill>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      From <span className="font-medium text-foreground">{mail.fromName}</span> ({mail.fromEmail}) · {fmtTime(mail.receivedAt)}
                    </p>
                  </div>
                  {mail.status === "unread" && (
                    <Button size="sm" onClick={() => void triageMail(mail)} disabled={!agent || busy}>
                      <Sparkles className="size-4" />
                      {busy ? "Triaging…" : "Run agent triage"}
                    </Button>
                  )}
                </div>

                <p className="mt-3 max-w-4xl whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {mail.body}
                </p>

                {mail.triageSummary && (
                  <div className="mt-4 rounded-md border border-border bg-muted/40 p-3 text-xs">
                    <div className="font-medium text-foreground">Agent Triage Summary</div>
                    <p className="mt-1 text-muted-foreground">{mail.triageSummary}</p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      {mail.projectId && (
                        <Link to="/projects" className="text-primary hover:underline">
                          View created project →
                        </Link>
                      )}
                      {mail.approvalId && (
                        <Link to="/approvals" className="inline-flex items-center gap-1 text-primary hover:underline">
                          <ShieldCheck className="size-3.5" />
                          Review & approve reply →
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add inbound lead email</DialogTitle>
            <DialogDescription>
              Paste a client inquiry to run it through your AI agent triage, project creation, and approval workflow.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addManualMail} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lead-name">From name</Label>
                <Input id="lead-name" required value={fromName} onChange={(e) => setFromName(e.target.value)} placeholder="Alex Mercer" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lead-email">From email</Label>
                <Input id="lead-email" type="email" required value={fromEmail} onChange={(e) => setFromEmail(e.target.value)} placeholder="alex@acme.com" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-subject">Subject</Label>
              <Input id="lead-subject" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Brand refresh & launch campaign" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-body">Email body</Label>
              <Textarea id="lead-body" required rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Paste the client's message…" />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setComposeOpen(false)}>Cancel</Button>
              <Button type="submit">Add to Inbox</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
