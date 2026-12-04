import { useSyncExternalStore } from "react";
import type { Activity, Agent, Approval, ApprovalState, Automation, ChatMessage, Client, Department, ID, KnowledgeSource, MailItem, Project, Task } from "@/lib/domain/types";
import * as seed from "./seed";

/** Local store (browser memory + localStorage). */
export interface AppState {
  companyId: ID;
  agents: Agent[]; departments: Department[]; clients: Client[]; projects: Project[]; tasks: Task[];
  approvals: Approval[]; automations: Automation[]; knowledge: KnowledgeSource[]; activity: Activity[]; chat: ChatMessage[];
  mails: MailItem[];
}

const KEY = "px-control-room-demo-v1";
const initial = (): AppState => ({
  companyId: "co_px",
  agents: seed.seedAgents, departments: seed.seedDepartments, clients: seed.seedClients, projects: seed.seedProjects,
  tasks: seed.seedTasks, approvals: seed.seedApprovals, automations: seed.seedAutomations, knowledge: seed.seedKnowledge,
  activity: seed.seedActivity, chat: [], mails: seed.seedMails,
});

let state: AppState = initial();
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  if (typeof window !== "undefined") localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}
export function setState(fn: (s: AppState) => AppState) { state = fn(state); emit(); }

/** Call once after mount to load persisted state (avoids SSR hydration mismatch). */
export function hydrateStore() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try { const raw = localStorage.getItem(KEY); if (raw) { state = { ...initial(), ...JSON.parse(raw) }; listeners.forEach((l) => l()); } } catch { /* ignore */ }
}
export function resetDemoData() { state = initial(); emit(); }

const serverSnapshot = initial();
export function useAppState<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => select(state),
    () => select(serverSnapshot),
  );
}
/** Company-scoped selector helper. */
export function useScoped<K extends Exclude<keyof AppState, "companyId">>(key: K): AppState[K] {
  const all = useAppState((s) => s[key]);
  const companyId = useAppState((s) => s.companyId);
  return (all as { companyId: ID }[]).filter((r) => r.companyId === companyId) as AppState[K];
}

export const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const now = () => new Date().toISOString();

function log(text: string, actor = "You") {
  state = { ...state, activity: [{ id: uid("ac"), companyId: state.companyId, origin: "demo", at: now(), actor, text }, ...state.activity] };
}

type Coll = "agents" | "clients" | "projects" | "tasks" | "automations";
export const actions = {
  setCompany(companyId: ID) { setState((s) => ({ ...s, companyId })); },
  create<K extends Coll>(key: K, input: Omit<AppState[K][number], "id" | "companyId" | "origin">, label: string) {
    const rec = { ...input, id: uid(key.slice(0, 2)), companyId: state.companyId, origin: "demo" } as AppState[K][number];
    state = { ...state, [key]: [rec, ...(state[key] as unknown[])] };
    log(`Created ${label}`); emit(); return rec;
  },
  update<K extends Coll>(key: K, id: ID, patch: Partial<AppState[K][number]>, label?: string) {
    state = { ...state, [key]: (state[key] as { id: ID }[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) };
    if (label) log(label); emit();
  },
  remove(key: Coll, id: ID, label: string) {
    state = { ...state, [key]: (state[key] as { id: ID }[]).filter((r) => r.id !== id) };
    log(`Deleted ${label}`); emit();
  },
  decide(id: ID, decision: ApprovalState, note?: string) {
    const a = state.approvals.find((x) => x.id === id && x.companyId === state.companyId);
    if (!a) return;
    const mailId = a.metadata?.mailId;
    const nextMailStatus = decision === "approved" ? "replied" : decision === "rejected" ? "triaged" : undefined;
    state = {
      ...state,
      approvals: state.approvals.map((x) => (x.id === id && x.companyId === state.companyId ? { ...x, state: decision, ...(note === undefined ? {} : { note }) } : x)),
      mails: mailId && nextMailStatus
        ? state.mails.map((m) => (m.id === mailId && m.companyId === state.companyId ? { ...m, status: nextMailStatus } : m))
        : state.mails,
    };
    log(`${decision.replace("_", " ")}: ${a.title}`); emit();
  },
  ingestMails(items: Omit<MailItem, "id" | "companyId" | "status">[]) {
    const existingExternal = new Set(state.mails.map((m) => m.externalId).filter(Boolean));
    const fresh: MailItem[] = items
      .filter((item) => !item.externalId || !existingExternal.has(item.externalId))
      .map((item) => ({
        ...item,
        id: uid("ml"),
        companyId: state.companyId,
        status: "unread",
      }));
    if (fresh.length === 0) return [];
    state = { ...state, mails: [...fresh, ...state.mails] };
    log(`Synced ${fresh.length} inbound email${fresh.length === 1 ? "" : "s"}`, "Mail Sync");
    emit();
    return fresh;
  },
  recordMailTriage(params: {
    mailId: ID;
    agentId: ID;
    agentName: string;
    origin: "demo" | "connected";
    clientName: string;
    industry: string;
    projectName: string;
    budgetEur: number;
    summary: string;
    tasks: string[];
    draftReply: string;
  }) {
    const mail = state.mails.find((m) => m.id === params.mailId && m.companyId === state.companyId);
    if (!mail) return null;

    const existingClient = state.clients.find(
      (c) => c.companyId === state.companyId && c.email.toLowerCase() === mail.fromEmail.toLowerCase(),
    );
    const client: Client = existingClient ?? {
      id: uid("cl"),
      companyId: state.companyId,
      origin: params.origin,
      name: params.clientName,
      industry: params.industry,
      contact: mail.fromName,
      email: mail.fromEmail,
      status: "lead",
    };

    const project: Project = {
      id: uid("pr"),
      companyId: state.companyId,
      origin: params.origin,
      name: params.projectName,
      clientId: client.id,
      status: "planning",
      budgetEur: params.budgetEur,
      dueDate: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
      ownerAgentId: params.agentId,
    };

    const newTasks: Task[] = params.tasks.map((title, idx) => ({
      id: uid("tk"),
      companyId: state.companyId,
      origin: params.origin,
      title,
      projectId: project.id,
      assignee: idx === 0 ? params.agentName : "Project Team",
      status: "todo",
      priority: idx === 0 ? "high" : "medium",
      dueDate: new Date(Date.now() + (idx + 2) * 86_400_000).toISOString().slice(0, 10),
    }));

    const approval: Approval = {
      id: uid("ap"),
      companyId: state.companyId,
      origin: params.origin,
      title: `Send reply & kickoff proposal to ${mail.fromName}`,
      agentId: params.agentId,
      kind: "External email",
      summary: `${params.summary}\n\nDrafted reply:\n${params.draftReply}`,
      impact: "high",
      state: "pending",
      createdAt: now(),
      metadata: {
        kind: "mail_reply",
        toEmail: mail.fromEmail,
        toName: mail.fromName,
        subject: mail.subject.startsWith("Re:") ? mail.subject : `Re: ${mail.subject}`,
        body: params.draftReply,
        mailId: mail.id,
        projectId: project.id,
      },
    };

    state = {
      ...state,
      clients: existingClient ? state.clients : [client, ...state.clients],
      projects: [project, ...state.projects],
      tasks: [...newTasks, ...state.tasks],
      approvals: [approval, ...state.approvals],
      mails: state.mails.map((m) =>
        m.id === mail.id
          ? {
              ...m,
              status: "awaiting_approval",
              assignedAgentId: params.agentId,
              clientId: client.id,
              projectId: project.id,
              approvalId: approval.id,
              triageSummary: params.summary,
              draftReply: params.draftReply,
            }
          : m,
      ),
    };
    log(`Triaged "${mail.subject}" → created ${project.name} & queued approval`, params.agentName);
    emit();
    return { client, project, tasks: newTasks, approval };
  },
  addChat(m: Omit<ChatMessage, "id" | "companyId" | "at">) {
    setState((s) => ({ ...s, chat: [...s.chat, { ...m, id: uid("msg"), companyId: s.companyId, at: now() }] }));
  },
  clearChat() { setState((s) => ({ ...s, chat: s.chat.filter((c) => c.companyId !== s.companyId) })); },
};
