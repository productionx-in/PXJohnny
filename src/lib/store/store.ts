import { useSyncExternalStore } from "react";
import type {
  Activity,
  Agent,
  Approval,
  ApprovalState,
  Automation,
  ChatMessage,
  Client,
  Department,
  Heartbeat,
  ID,
  KnowledgeSource,
  MailItem,
  Project,
  Task,
  UsageLog,
} from "@/lib/domain/types";
import { loadWorkspaceServerFn, persistMutationServerFn } from "@/lib/db/db.functions";
import * as seed from "./seed";

/** Reactive workspace store backed by SQLite (Local Mode) or Postgres (Cloud Mode) with localStorage fallback. */
export interface AppState {
  companyId: ID;
  dbDriver: "sqlite" | "postgres" | "memory";
  agents: Agent[];
  departments: Department[];
  clients: Client[];
  projects: Project[];
  tasks: Task[];
  approvals: Approval[];
  automations: Automation[];
  knowledge: KnowledgeSource[];
  activity: Activity[];
  chat: ChatMessage[];
  mails: MailItem[];
  heartbeats: Heartbeat[];
  usageLogs: UsageLog[];
}

const KEY = "px-control-room-v2";
const initial = (): AppState => ({
  companyId: "co_px",
  dbDriver: "memory",
  agents: seed.seedAgents,
  departments: seed.seedDepartments,
  clients: seed.seedClients,
  projects: seed.seedProjects,
  tasks: seed.seedTasks,
  approvals: seed.seedApprovals,
  automations: seed.seedAutomations,
  knowledge: seed.seedKnowledge,
  activity: seed.seedActivity,
  chat: [],
  mails: seed.seedMails,
  heartbeats: [],
  usageLogs: [],
});

let state: AppState = initial();
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  if (typeof window !== "undefined") localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}
export function setState(fn: (s: AppState) => AppState) {
  state = fn(state);
  emit();
}

function syncRemote(args: Parameters<typeof persistMutationServerFn>[0]["data"]) {
  if (typeof window === "undefined") return;
  void persistMutationServerFn({ data: args }).catch(() => {});
}

export async function refreshWorkspaceFromDb(companyId = state.companyId) {
  if (typeof window === "undefined") return;
  try {
    const snap = await loadWorkspaceServerFn({ data: { companyId } });
    state = {
      ...state,
      companyId: snap.companyId,
      dbDriver: snap.driver,
      agents: snap.agents,
      departments: snap.departments,
      clients: snap.clients,
      projects: snap.projects,
      tasks: snap.tasks,
      approvals: snap.approvals,
      automations: snap.automations,
      knowledge: snap.knowledge,
      activity: snap.activity,
      chat: snap.chat,
      mails: snap.mails,
      heartbeats: snap.heartbeats,
      usageLogs: snap.usageLogs,
    };
    emit();
  } catch {
    // Keep local state if server DB is unavailable
  }
}

/** Call once after mount to load persisted state and sync from SQLite/Postgres. */
export function hydrateStore() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      state = { ...initial(), ...JSON.parse(raw) };
      listeners.forEach((l) => l());
    }
  } catch {
    /* ignore */
  }
  void refreshWorkspaceFromDb(state.companyId);
}

export function resetDemoData() {
  state = initial();
  emit();
}

const serverSnapshot = initial();
export function useAppState<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => select(state),
    () => select(serverSnapshot),
  );
}

/** Company-scoped selector helper. */
export function useScoped<K extends Exclude<keyof AppState, "companyId" | "dbDriver">>(key: K): AppState[K] {
  const all = useAppState((s) => s[key]);
  const companyId = useAppState((s) => s.companyId);
  return (all as { companyId: ID }[]).filter((r) => r.companyId === companyId) as AppState[K];
}

export const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const now = () => new Date().toISOString();

function log(text: string, actor = "You") {
  const entry: Activity = { id: uid("ac"), companyId: state.companyId, origin: "local", at: now(), actor, text };
  state = { ...state, activity: [entry, ...state.activity] };
  syncRemote({ kind: "insert_activity", payload: entry });
}

type Coll = "agents" | "clients" | "projects" | "tasks" | "automations";
const UPSERT_KIND: Record<Coll, "upsert_agent" | "upsert_client" | "upsert_project" | "upsert_task" | "upsert_automation"> = {
  agents: "upsert_agent",
  clients: "upsert_client",
  projects: "upsert_project",
  tasks: "upsert_task",
  automations: "upsert_automation",
};

export const actions = {
  setCompany(companyId: ID) {
    setState((s) => ({ ...s, companyId }));
    void refreshWorkspaceFromDb(companyId);
  },
  create<K extends Coll>(key: K, input: Omit<AppState[K][number], "id" | "companyId" | "origin">, label: string) {
    const rec = { ...input, id: uid(key.slice(0, 2)), companyId: state.companyId, origin: "local" } as AppState[K][number];
    state = { ...state, [key]: [rec, ...(state[key] as unknown[])] };
    syncRemote({ kind: UPSERT_KIND[key], payload: rec });
    log(`Created ${label}`);
    emit();
    return rec;
  },
  update<K extends Coll>(key: K, id: ID, patch: Partial<AppState[K][number]>, label?: string) {
    let updated: AppState[K][number] | undefined;
    state = {
      ...state,
      [key]: (state[key] as { id: ID }[]).map((r) => {
        if (r.id !== id) return r;
        updated = { ...r, ...patch } as AppState[K][number];
        return updated;
      }),
    };
    if (updated) syncRemote({ kind: UPSERT_KIND[key], payload: updated });
    if (label) log(label);
    emit();
  },
  remove(key: Coll, id: ID, label: string) {
    state = { ...state, [key]: (state[key] as { id: ID }[]).filter((r) => r.id !== id) };
    syncRemote({ kind: "delete_record", table: key, id });
    log(`Deleted ${label}`);
    emit();
  },
  decide(id: ID, decision: ApprovalState, note?: string) {
    const a = state.approvals.find((x) => x.id === id && x.companyId === state.companyId);
    if (!a) return;
    const mailId = a.metadata?.mailId;
    const nextMailStatus = decision === "approved" ? "replied" : decision === "rejected" ? "triaged" : undefined;
    let updatedApproval: Approval | undefined;
    let updatedMail: MailItem | undefined;

    state = {
      ...state,
      approvals: state.approvals.map((x) => {
        if (x.id === id && x.companyId === state.companyId) {
          updatedApproval = { ...x, state: decision, ...(note === undefined ? {} : { note }) };
          return updatedApproval;
        }
        return x;
      }),
      mails:
        mailId && nextMailStatus
          ? state.mails.map((m) => {
              if (m.id === mailId && m.companyId === state.companyId) {
                updatedMail = { ...m, status: nextMailStatus };
                return updatedMail;
              }
              return m;
            })
          : state.mails,
    };
    if (updatedApproval) syncRemote({ kind: "upsert_approval", payload: updatedApproval });
    if (updatedMail) syncRemote({ kind: "upsert_mail", payload: updatedMail });
    log(`${decision.replace("_", " ")}: ${a.title}`);
    emit();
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
    for (const m of fresh) syncRemote({ kind: "upsert_mail", payload: m });
    log(`Synced ${fresh.length} inbound email${fresh.length === 1 ? "" : "s"}`, "Mail Sync");
    emit();
    return fresh;
  },
  recordMailTriage(params: {
    mailId: ID;
    agentId: ID;
    agentName: string;
    origin: "local" | "cloud" | "connected" | "demo";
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
      executionTarget: "cloud",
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

    let updatedMail: MailItem | undefined;
    state = {
      ...state,
      clients: existingClient ? state.clients : [client, ...state.clients],
      projects: [project, ...state.projects],
      tasks: [...newTasks, ...state.tasks],
      approvals: [approval, ...state.approvals],
      mails: state.mails.map((m) => {
        if (m.id === mail.id) {
          updatedMail = {
            ...m,
            status: "awaiting_approval",
            assignedAgentId: params.agentId,
            clientId: client.id,
            projectId: project.id,
            approvalId: approval.id,
            triageSummary: params.summary,
            draftReply: params.draftReply,
          };
          return updatedMail;
        }
        return m;
      }),
    };

    if (!existingClient) syncRemote({ kind: "upsert_client", payload: client });
    syncRemote({ kind: "upsert_project", payload: project });
    for (const tk of newTasks) syncRemote({ kind: "upsert_task", payload: tk });
    syncRemote({ kind: "upsert_approval", payload: approval });
    if (updatedMail) syncRemote({ kind: "upsert_mail", payload: updatedMail });

    log(`Triaged "${mail.subject}" → created ${project.name} & queued approval`, params.agentName);
    emit();
    return { client, project, tasks: newTasks, approval };
  },
  addChat(m: Omit<ChatMessage, "id" | "companyId" | "at">) {
    const msg: ChatMessage = { ...m, id: uid("msg"), companyId: state.companyId, at: now() };
    setState((s) => ({ ...s, chat: [...s.chat, msg] }));
    syncRemote({ kind: "insert_chat", payload: msg });
  },
  clearChat() {
    const cid = state.companyId;
    setState((s) => ({ ...s, chat: s.chat.filter((c) => c.companyId !== cid) }));
    syncRemote({ kind: "clear_chat", companyId: cid });
  },
};
