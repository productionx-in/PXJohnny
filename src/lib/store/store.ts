import { useSyncExternalStore } from "react";
import type { Activity, Agent, Approval, ApprovalState, Automation, ChatMessage, Client, Department, ID, KnowledgeSource, Project, Task } from "@/lib/domain/types";
import * as seed from "./seed";

/** Local demo store (browser memory + localStorage). Swap for connected services in src/lib/services when a backend exists. */
export interface AppState {
  companyId: ID;
  agents: Agent[]; departments: Department[]; clients: Client[]; projects: Project[]; tasks: Task[];
  approvals: Approval[]; automations: Automation[]; knowledge: KnowledgeSource[]; activity: Activity[]; chat: ChatMessage[];
}

const KEY = "px-control-room-demo-v1";
const initial = (): AppState => ({
  companyId: "co_px",
  agents: seed.seedAgents, departments: seed.seedDepartments, clients: seed.seedClients, projects: seed.seedProjects,
  tasks: seed.seedTasks, approvals: seed.seedApprovals, automations: seed.seedAutomations, knowledge: seed.seedKnowledge,
  activity: seed.seedActivity, chat: [],
});

let state: AppState = initial();
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  if (typeof window !== "undefined") localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}
export function setState(fn: (s: AppState) => AppState) { state = fn(state); emit(); }

/** Call once after mount to load persisted demo state (avoids SSR hydration mismatch). */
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
    state = { ...state, approvals: state.approvals.map((x) => (x.id === id && x.companyId === state.companyId ? { ...x, state: decision, ...(note === undefined ? {} : { note }) } : x)) };
    log(`${decision.replace("_", " ")}: ${a.title}`); emit();
  },
  addChat(m: Omit<ChatMessage, "id" | "companyId" | "at">) {
    setState((s) => ({ ...s, chat: [...s.chat, { ...m, id: uid("msg"), companyId: s.companyId, at: now() }] }));
  },
  clearChat() { setState((s) => ({ ...s, chat: s.chat.filter((c) => c.companyId !== s.companyId) })); },
};
