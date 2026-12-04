import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, MessageSquareText, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, fmtTime, ModeBadge, PageHeader, StatusPill } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Approval } from "@/lib/domain/types";
import { getServerConnectionStatus } from "@/lib/services/ai.functions";
import { sendApprovedEmailServerFn } from "@/lib/services/mail.functions";
import { actions, useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/approvals")({
  head: () => pageHead("Approvals", "Review and decide on actions awaiting human approval."),
  component: ApprovalsPage,
});

const states = ["pending", "approved", "rejected", "changes_requested"] as const;

function ApprovalsPage() {
  const approvals = useScoped("approvals");
  const agents = useScoped("agents");
  const [filter, setFilter] = useState("pending");
  const [requestFor, setRequestFor] = useState<Approval | null>(null);
  const [note, setNote] = useState("");
  const list = useMemo(() => approvals.filter((approval) => filter === "all" || approval.state === filter), [approvals, filter]);
  const pendingCount = approvals.filter((approval) => approval.state === "pending").length;

  const [busyId, setBusyId] = useState<string | null>(null);
  const { data: status } = useQuery({
    queryKey: ["server-connection-status"],
    queryFn: () => getServerConnectionStatus(),
    staleTime: 60_000,
  });

  const decide = async (approval: Approval, decision: Approval["state"]) => {
    if (decision === "approved" && approval.metadata?.kind === "mail_reply") {
      setBusyId(approval.id);
      try {
        const res = await sendApprovedEmailServerFn({
          data: {
            toEmail: approval.metadata.toEmail,
            toName: approval.metadata.toName,
            subject: approval.metadata.subject,
            body: approval.metadata.body,
          },
        });
        actions.decide(approval.id, decision);
        toast.success(res.sent ? res.detail : `Approved · ${res.detail}`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to dispatch approved email");
      } finally {
        setBusyId(null);
      }
      return;
    }
    actions.decide(approval.id, decision);
    toast.success(`Approval ${decision.replace("_", " ")}`);
  };

  const requestChanges = () => {
    if (!requestFor || !note.trim()) return;
    actions.decide(requestFor.id, "changes_requested", note.trim());
    toast.success("Changes requested");
    setRequestFor(null);
    setNote("");
  };

  return (
    <>
      <PageHeader eyebrow="Human review" title="Approvals" description="External and high-impact actions stay on hold until a person decides." actions={<><ModeBadge mode={status?.mail.mode ?? "demo"} label="Dispatch" /><StatusPill value={`${pendingCount} pending`} /></>} />
      <div className="mb-4 flex items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{pendingCount === 0 ? "No actions are waiting for review." : `${pendingCount} action${pendingCount === 1 ? "" : "s"} waiting for review.`}</p><Select value={filter} onValueChange={setFilter}><SelectTrigger aria-label="Filter approvals" className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="pending">Pending</SelectItem>{states.slice(1).map((state) => <SelectItem key={state} value={state}>{state.replace("_", " ")}</SelectItem>)}<SelectItem value="all">All approvals</SelectItem></SelectContent></Select></div>
      {list.length === 0 ? <EmptyState icon={ShieldCheck} title={filter === "pending" ? "Queue is clear" : "No matching approvals"} description={filter === "pending" ? "New agent actions that need review will appear here." : "Choose another review state to see more records."} /> : (
        <ul className="space-y-3">{list.map((approval) => (
          <li key={approval.id} className="rounded-md border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-medium text-foreground">{approval.title}</h2><StatusPill value={approval.impact} /><StatusPill value={approval.state} /></div><p className="mt-1 text-xs text-muted-foreground">{approval.kind} · {agents.find((agent) => agent.id === approval.agentId)?.name ?? "Unknown agent"} · {fmtTime(approval.createdAt)}</p></div></div>
            <p className="mt-3 max-w-4xl whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{approval.summary}</p>
            {approval.note && <p className="mt-3 border-l-2 border-info pl-3 text-sm text-info">Review note: {approval.note}</p>}
            {approval.state === "pending" && <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" disabled={busyId === approval.id} onClick={() => void decide(approval, "approved")}><Check className="size-4" />{busyId === approval.id ? "Sending…" : "Approve"}</Button><Button size="sm" variant="outline" disabled={busyId === approval.id} onClick={() => { setRequestFor(approval); setNote(""); }}><MessageSquareText className="size-4" />Request changes</Button><Button size="sm" variant="ghost" disabled={busyId === approval.id} onClick={() => void decide(approval, "rejected")}><X className="size-4" />Reject</Button></div>}
          </li>
        ))}</ul>
      )}
      <Dialog open={Boolean(requestFor)} onOpenChange={(next) => { if (!next) { setRequestFor(null); setNote(""); } }}><DialogContent><DialogHeader><DialogTitle>Request changes</DialogTitle><DialogDescription>Leave a note for {requestFor?.title ?? "this action"}. The action remains paused until it is reviewed again.</DialogDescription></DialogHeader><Textarea aria-label="Requested changes" rows={4} placeholder="What should be changed?" value={note} onChange={(event) => setNote(event.target.value)} /><DialogFooter><Button type="button" variant="ghost" onClick={() => setRequestFor(null)}>Cancel</Button><Button type="button" onClick={requestChanges} disabled={!note.trim()}>Send request</Button></DialogFooter></DialogContent></Dialog>
    </>
  );
}