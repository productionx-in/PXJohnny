import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import type { Agent, AgentStatus, ApprovalPolicy, BrainScope, ModelTier, ProviderId } from "@/lib/domain/types";
import { AVAILABLE_TOOLS, PROVIDERS } from "@/lib/services/interfaces";
import { actions, useScoped } from "@/lib/store/store";
import { toast } from "sonner";

export const POLICY_LABEL: Record<ApprovalPolicy, string> = {
  always: "Always require approval", external_only: "Approve external actions", high_impact: "Approve high-impact only", never: "No approval (internal only)",
};

type Draft = Omit<Agent, "id" | "companyId" | "origin">;
const blank = (): Draft => ({
  name: "", role: "", departmentId: "", isOrchestrator: false, brainScope: "company", instructions: "",
  model: { provider: "claude-cli", model: "claude-sonnet-4", tier: "balanced", temperature: 0.4, maxTokens: 4000 },
  tools: [], knowledgeScope: [], approvalPolicy: "external_only", status: "draft", runs: [], updatedAt: new Date().toISOString(),
});

export function AgentFormDialog({ open, onOpenChange, agent }: { open: boolean; onOpenChange: (o: boolean) => void; agent?: Agent }) {
  const departments = useScoped("departments");
  const [d, setD] = useState<Draft>(blank());
  const [scope, setScope] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (open) { const b = agent ?? blank(); setD(b); setScope(b.knowledgeScope.join(", ")); setErr(null); } }, [open, agent]);
  const provider = PROVIDERS.find((p) => p.id === d.model.provider) ?? PROVIDERS[0]!;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.name.trim() || !d.role.trim()) return setErr("Name and role are required");
    const rec = { ...d, knowledgeScope: scope.split(",").map((s) => s.trim()).filter(Boolean), updatedAt: new Date().toISOString() };
    if (agent) { actions.update("agents", agent.id, rec, `Updated agent ${rec.name}`); toast.success("Agent updated"); }
    else { actions.create("agents", rec, `agent ${rec.name}`); toast.success("Agent created"); }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={save} className="space-y-4">
          <DialogHeader><DialogTitle>{agent ? "Edit agent" : "New agent"}</DialogTitle><DialogDescription>Configure model tier, tools (including omnibridge), and brain scope.</DialogDescription></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <F label="Name *"><Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></F>
            <F label="Department">
              <Select value={d.departmentId} onValueChange={(v) => setD({ ...d, departmentId: v })}>
                <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>{departments.map((x) => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F label="Role *" full><Input value={d.role} onChange={(e) => setD({ ...d, role: e.target.value })} /></F>
            <F label="Instructions" full><Textarea rows={4} value={d.instructions} onChange={(e) => setD({ ...d, instructions: e.target.value })} /></F>
            <F label="Provider">
              <Select value={d.model.provider} onValueChange={(v) => { const p = PROVIDERS.find((x) => x.id === v) ?? PROVIDERS[0]!; setD({ ...d, model: { ...d.model, provider: v as ProviderId, model: p.models[0]! } }); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PROVIDERS.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F label="Model">
              <Select value={d.model.model} onValueChange={(v) => setD({ ...d, model: { ...d.model, model: v } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{provider.models.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F label="Model tier">
              <Select value={d.model.tier ?? "balanced"} onValueChange={(v) => setD({ ...d, model: { ...d.model, tier: v as ModelTier } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fast">fast</SelectItem>
                  <SelectItem value="balanced">balanced</SelectItem>
                  <SelectItem value="heavy">heavy</SelectItem>
                </SelectContent>
              </Select>
            </F>
            <F label="Brain scope">
              <Select value={d.brainScope ?? "company"} onValueChange={(v) => setD({ ...d, brainScope: v as BrainScope })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="company">company-brain (client & ops)</SelectItem>
                  <SelectItem value="personal">personal-brain (isolated)</SelectItem>
                </SelectContent>
              </Select>
            </F>
            <F label="Temperature"><Input type="number" step="0.1" min="0" max="2" value={d.model.temperature} onChange={(e) => setD({ ...d, model: { ...d.model, temperature: Number(e.target.value) } })} /></F>
            <F label="Max tokens"><Input type="number" value={d.model.maxTokens} onChange={(e) => setD({ ...d, model: { ...d.model, maxTokens: Number(e.target.value) } })} /></F>
            <F label="Approval policy">
              <Select value={d.approvalPolicy} onValueChange={(v) => setD({ ...d, approvalPolicy: v as ApprovalPolicy })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(POLICY_LABEL).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F label="Status">
              <Select value={d.status} onValueChange={(v) => setD({ ...d, status: v as AgentStatus })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["active", "idle", "paused", "draft"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F label="Knowledge scope (comma separated)" full><Input value={scope} onChange={(e) => setScope(e.target.value)} /></F>
            <F label="Permitted tools" full>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {AVAILABLE_TOOLS.map((t) => (
                  <label key={t} className="flex items-center gap-2 font-mono text-xs">
                    <Checkbox checked={d.tools.includes(t)} onCheckedChange={(c) => setD({ ...d, tools: c ? [...d.tools, t] : d.tools.filter((x) => x !== t) })} />{t}
                  </label>
                ))}
              </div>
            </F>
          </div>
          {err && <p className="text-sm text-destructive">{err}</p>}
          <DialogFooter><Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit">Save agent</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
const F = ({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) => <div className={full ? "grid gap-1.5 sm:col-span-2" : "grid gap-1.5"}><Label>{label}</Label>{children}</div>;
