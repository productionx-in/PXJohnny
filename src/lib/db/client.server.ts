import { createRequire } from "node:module";
import path from "node:path";
import postgres from "postgres";
import type {
  Activity,
  Agent,
  Approval,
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
import * as seed from "@/lib/store/seed";
import { CORE_DDL_STATEMENTS } from "./schema";

export type DbDriver = "sqlite" | "postgres" | "memory";

interface SqliteStatement {
  run(...params: unknown[]): unknown;
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

interface SqliteDb {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
}

export interface WorkspaceSnapshot {
  driver: DbDriver;
  companyId: ID;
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

export function getDatabaseUrl(): string {
  const url = process.env["DATABASE_URL"]?.trim();
  if (url) return url;
  return "file:./local.db";
}

export function detectDbDriver(url = getDatabaseUrl()): DbDriver {
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) return "postgres";
  if (url.startsWith("file:") || url.endsWith(".db") || url.endsWith(".sqlite")) return "sqlite";
  return "memory";
}

let pgClient: ReturnType<typeof postgres> | null = null;
let sqliteClient: SqliteDb | null = null;
let initialized = false;

function getSqlite(): SqliteDb {
  if (sqliteClient) return sqliteClient;
  const req = createRequire(import.meta.url);
  const { DatabaseSync } = req("node:sqlite") as { DatabaseSync: new (file: string) => SqliteDb };
  const raw = getDatabaseUrl();
  const filePath = raw.startsWith("file:") ? raw.slice("file:".length) : raw;
  const resolved = filePath === ":memory:" ? ":memory:" : path.resolve(process.cwd(), filePath);
  sqliteClient = new DatabaseSync(resolved);
  return sqliteClient;
}

function getPostgres() {
  if (pgClient) return pgClient;
  pgClient = postgres(getDatabaseUrl(), { prepare: false, max: 5 });
  return pgClient;
}

/** Convert `?` placeholders to `$1, $2, ...` for Postgres. */
function toPgParams(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

export async function dbAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const driver = detectDbDriver();
  if (driver === "postgres") {
    const pg = getPostgres();
    const rows = await pg.unsafe(toPgParams(sql), params as never[]);
    return rows as unknown as T[];
  }
  const db = getSqlite();
  return db.prepare(sql).all(...params) as T[];
}

export async function dbRun(sql: string, params: unknown[] = []): Promise<void> {
  const driver = detectDbDriver();
  if (driver === "postgres") {
    const pg = getPostgres();
    await pg.unsafe(toPgParams(sql), params as never[]);
    return;
  }
  const db = getSqlite();
  db.prepare(sql).run(...params);
}

export async function ensureDbInitialized(): Promise<DbDriver> {
  const driver = detectDbDriver();
  if (initialized) return driver;

  for (const ddl of CORE_DDL_STATEMENTS) {
    await dbRun(ddl);
  }

  const existing = await dbAll<{ id: string }>("SELECT id FROM workspaces LIMIT 1");
  if (existing.length === 0) {
    await seedDatabase();
  }
  initialized = true;
  return driver;
}

export function resetDbCacheForTests() {
  initialized = false;
  sqliteClient = null;
}

async function seedDatabase(): Promise<void> {
  for (const co of seed.COMPANIES) {
    await dbRun(
      "INSERT INTO workspaces (id, name, slug, group_name, status) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
      [co.id, co.name, co.slug, co.group, co.status],
    );
  }
  for (const dep of seed.seedDepartments) {
    await dbRun(
      "INSERT INTO departments (id, company_id, origin, name, lead, description) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
      [dep.id, dep.companyId, "local", dep.name, dep.lead, dep.description],
    );
  }
  for (const ag of seed.seedAgents) {
    await upsertAgentDb({ ...ag, origin: "local" });
  }
  for (const cl of seed.seedClients) {
    await upsertClientDb({ ...cl, origin: "local" });
  }
  for (const pr of seed.seedProjects) {
    await upsertProjectDb({ ...pr, origin: "local" });
  }
  for (const tk of seed.seedTasks) {
    await upsertTaskDb({ ...tk, origin: "local" });
  }
  for (const ap of seed.seedApprovals) {
    await upsertApprovalDb({ ...ap, origin: "local" });
  }
  for (const au of seed.seedAutomations) {
    await upsertAutomationDb({ ...au, origin: "local" });
  }
  for (const kn of seed.seedKnowledge) {
    await upsertKnowledgeDb({ ...kn, origin: "local" });
  }
  for (const ac of seed.seedActivity) {
    await insertActivityDb({ ...ac, origin: "local" });
  }
  for (const ml of seed.seedMails) {
    await upsertMailDb({ ...ml, origin: "local" });
  }
}

export async function upsertAgentDb(a: Agent) {
  await dbRun(
    `INSERT INTO agents (id, company_id, origin, name, role, department_id, is_orchestrator, instructions, model_json, tools_json, knowledge_scope_json, approval_policy, status, runs_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       name = excluded.name, role = excluded.role, department_id = excluded.department_id,
       is_orchestrator = excluded.is_orchestrator, instructions = excluded.instructions,
       model_json = excluded.model_json, tools_json = excluded.tools_json,
       knowledge_scope_json = excluded.knowledge_scope_json, approval_policy = excluded.approval_policy,
       status = excluded.status, runs_json = excluded.runs_json, updated_at = excluded.updated_at`,
    [
      a.id, a.companyId, a.origin, a.name, a.role, a.departmentId, a.isOrchestrator ? 1 : 0,
      a.instructions, JSON.stringify(a.model), JSON.stringify(a.tools),
      JSON.stringify(a.knowledgeScope), a.approvalPolicy, a.status, JSON.stringify(a.runs), a.updatedAt,
    ],
  );
}

export async function upsertClientDb(c: Client) {
  await dbRun(
    `INSERT INTO clients (id, company_id, origin, name, industry, contact, email, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       name = excluded.name, industry = excluded.industry, contact = excluded.contact,
       email = excluded.email, status = excluded.status`,
    [c.id, c.companyId, c.origin, c.name, c.industry, c.contact, c.email, c.status],
  );
}

export async function upsertProjectDb(p: Project) {
  await dbRun(
    `INSERT INTO projects (id, company_id, origin, name, client_id, status, budget_eur, due_date, owner_agent_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       name = excluded.name, client_id = excluded.client_id, status = excluded.status,
       budget_eur = excluded.budget_eur, due_date = excluded.due_date, owner_agent_id = excluded.owner_agent_id`,
    [p.id, p.companyId, p.origin, p.name, p.clientId, p.status, p.budgetEur, p.dueDate, p.ownerAgentId ?? null],
  );
}

export async function upsertTaskDb(t: Task) {
  await dbRun(
    `INSERT INTO tasks (id, company_id, origin, title, project_id, assignee, status, priority, due_date, execution_target, required_tools_json, prompt, worker_output)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       title = excluded.title, project_id = excluded.project_id, assignee = excluded.assignee,
       status = excluded.status, priority = excluded.priority, due_date = excluded.due_date,
       execution_target = excluded.execution_target, required_tools_json = excluded.required_tools_json,
       prompt = excluded.prompt, worker_output = excluded.worker_output`,
    [
      t.id, t.companyId, t.origin, t.title, t.projectId, t.assignee, t.status, t.priority,
      t.dueDate, t.executionTarget ?? "cloud", t.requiredTools ? JSON.stringify(t.requiredTools) : null,
      t.prompt ?? null, t.workerOutput ?? null,
    ],
  );
}

export async function upsertApprovalDb(a: Approval) {
  await dbRun(
    `INSERT INTO approvals (id, company_id, origin, title, agent_id, kind, summary, impact, state, created_at, note, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       state = excluded.state, note = excluded.note, summary = excluded.summary, metadata_json = excluded.metadata_json`,
    [
      a.id, a.companyId, a.origin, a.title, a.agentId, a.kind, a.summary, a.impact,
      a.state, a.createdAt, a.note ?? null, a.metadata ? JSON.stringify(a.metadata) : null,
    ],
  );
}

export async function upsertAutomationDb(a: Automation) {
  await dbRun(
    `INSERT INTO automations (id, company_id, origin, name, trigger_text, agent_id, enabled, last_run)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       name = excluded.name, trigger_text = excluded.trigger_text, agent_id = excluded.agent_id,
       enabled = excluded.enabled, last_run = excluded.last_run`,
    [a.id, a.companyId, a.origin, a.name, a.trigger, a.agentId, a.enabled ? 1 : 0, a.lastRun ?? null],
  );
}

export async function upsertKnowledgeDb(k: KnowledgeSource) {
  await dbRun(
    `INSERT INTO company_brain (id, company_id, origin, title, type, scope, content, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       title = excluded.title, type = excluded.type, scope = excluded.scope,
       content = excluded.content, updated_at = excluded.updated_at`,
    [k.id, k.companyId, k.origin, k.title, k.type, k.scope, k.content ?? null, k.updatedAt],
  );
}

export async function upsertMailDb(m: MailItem) {
  await dbRun(
    `INSERT INTO mails (id, company_id, origin, external_id, from_name, from_email, subject, body, received_at, status, assigned_agent_id, client_id, project_id, approval_id, triage_summary, draft_reply)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       status = excluded.status, assigned_agent_id = excluded.assigned_agent_id,
       client_id = excluded.client_id, project_id = excluded.project_id,
       approval_id = excluded.approval_id, triage_summary = excluded.triage_summary, draft_reply = excluded.draft_reply`,
    [
      m.id, m.companyId, m.origin, m.externalId ?? null, m.fromName, m.fromEmail, m.subject,
      m.body, m.receivedAt, m.status, m.assignedAgentId ?? null, m.clientId ?? null,
      m.projectId ?? null, m.approvalId ?? null, m.triageSummary ?? null, m.draftReply ?? null,
    ],
  );
}

export async function insertActivityDb(a: Activity) {
  await dbRun(
    "INSERT INTO activity_logs (id, company_id, origin, at, actor, text) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
    [a.id, a.companyId, a.origin, a.at, a.actor, a.text],
  );
}

export async function insertHeartbeatDb(h: Heartbeat) {
  await dbRun(
    `INSERT INTO heartbeats (id, company_id, agent_id, trigger_text, status, summary, started_at, finished_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET status = excluded.status, summary = excluded.summary, finished_at = excluded.finished_at`,
    [h.id, h.companyId, h.agentId, h.trigger, h.status, h.summary, h.startedAt, h.finishedAt ?? null],
  );
}

export async function insertUsageLogDb(u: UsageLog) {
  await dbRun(
    `INSERT INTO usage_logs (id, company_id, agent_id, provider, model, tokens, cost_eur, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
    [u.id, u.companyId, u.agentId ?? null, u.provider, u.model, u.tokens, u.costEur, u.createdAt],
  );
}

export async function insertChatDb(m: ChatMessage) {
  await dbRun(
    "INSERT INTO chat_messages (id, company_id, role, content, at, agent_id) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
    [m.id, m.companyId, m.role, m.content, m.at, m.agentId ?? null],
  );
}

export async function deleteRecordDb(table: "agents" | "clients" | "projects" | "tasks" | "automations" | "company_brain", id: ID) {
  await dbRun(`DELETE FROM ${table} WHERE id = ?`, [id]);
}

export async function clearChatDb(companyId: ID) {
  await dbRun("DELETE FROM chat_messages WHERE company_id = ?", [companyId]);
}

export async function listQueuedLocalWorkerTasks(companyId?: ID): Promise<Task[]> {
  await ensureDbInitialized();
  const rows = companyId
    ? await dbAll<Record<string, unknown>>("SELECT * FROM tasks WHERE status = 'queued_for_local_worker' AND company_id = ?", [companyId])
    : await dbAll<Record<string, unknown>>("SELECT * FROM tasks WHERE status = 'queued_for_local_worker'");
  return rows.map(mapTaskRow);
}

function mapTaskRow(r: Record<string, unknown>): Task {
  return {
    id: String(r["id"]),
    companyId: String(r["company_id"]),
    origin: String(r["origin"]) as Task["origin"],
    title: String(r["title"]),
    projectId: String(r["project_id"]),
    assignee: String(r["assignee"]),
    status: String(r["status"]) as Task["status"],
    priority: String(r["priority"]) as Task["priority"],
    dueDate: String(r["due_date"]),
    executionTarget: (r["execution_target"] ? String(r["execution_target"]) : "cloud") as Task["executionTarget"],
    ...(r["required_tools_json"] ? { requiredTools: JSON.parse(String(r["required_tools_json"])) as string[] } : {}),
    ...(r["prompt"] ? { prompt: String(r["prompt"]) } : {}),
    ...(r["worker_output"] ? { workerOutput: String(r["worker_output"]) } : {}),
  };
}

export async function loadWorkspaceSnapshot(companyId: ID): Promise<WorkspaceSnapshot> {
  const driver = await ensureDbInitialized();

  const [depRows, agRows, clRows, prRows, tkRows, apRows, auRows, knRows, acRows, chRows, mlRows, hbRows, usRows] =
    await Promise.all([
      dbAll("SELECT * FROM departments WHERE company_id = ?", [companyId]),
      dbAll("SELECT * FROM agents WHERE company_id = ?", [companyId]),
      dbAll("SELECT * FROM clients WHERE company_id = ?", [companyId]),
      dbAll("SELECT * FROM projects WHERE company_id = ?", [companyId]),
      dbAll("SELECT * FROM tasks WHERE company_id = ?", [companyId]),
      dbAll("SELECT * FROM approvals WHERE company_id = ? ORDER BY created_at DESC", [companyId]),
      dbAll("SELECT * FROM automations WHERE company_id = ?", [companyId]),
      dbAll("SELECT * FROM company_brain WHERE company_id = ? ORDER BY updated_at DESC", [companyId]),
      dbAll("SELECT * FROM activity_logs WHERE company_id = ? ORDER BY at DESC LIMIT 100", [companyId]),
      dbAll("SELECT * FROM chat_messages WHERE company_id = ? ORDER BY at ASC", [companyId]),
      dbAll("SELECT * FROM mails WHERE company_id = ? ORDER BY received_at DESC", [companyId]),
      dbAll("SELECT * FROM heartbeats WHERE company_id = ? ORDER BY started_at DESC LIMIT 50", [companyId]),
      dbAll("SELECT * FROM usage_logs WHERE company_id = ? ORDER BY created_at DESC LIMIT 100", [companyId]),
    ]);

  return {
    driver,
    companyId,
    departments: depRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      origin: String(r["origin"]) as Department["origin"],
      name: String(r["name"]),
      lead: String(r["lead"]),
      description: String(r["description"]),
    })),
    agents: agRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      origin: String(r["origin"]) as Agent["origin"],
      name: String(r["name"]),
      role: String(r["role"]),
      departmentId: String(r["department_id"]),
      isOrchestrator: Boolean(r["is_orchestrator"]),
      instructions: String(r["instructions"]),
      model: JSON.parse(String(r["model_json"])) as Agent["model"],
      tools: JSON.parse(String(r["tools_json"])) as string[],
      knowledgeScope: JSON.parse(String(r["knowledge_scope_json"])) as string[],
      approvalPolicy: String(r["approval_policy"]) as Agent["approvalPolicy"],
      status: String(r["status"]) as Agent["status"],
      runs: JSON.parse(String(r["runs_json"])) as Agent["runs"],
      updatedAt: String(r["updated_at"]),
    })),
    clients: clRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      origin: String(r["origin"]) as Client["origin"],
      name: String(r["name"]),
      industry: String(r["industry"]),
      contact: String(r["contact"]),
      email: String(r["email"]),
      status: String(r["status"]) as Client["status"],
    })),
    projects: prRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      origin: String(r["origin"]) as Project["origin"],
      name: String(r["name"]),
      clientId: String(r["client_id"]),
      status: String(r["status"]) as Project["status"],
      budgetEur: Number(r["budget_eur"]),
      dueDate: String(r["due_date"]),
      ...(r["owner_agent_id"] ? { ownerAgentId: String(r["owner_agent_id"]) } : {}),
    })),
    tasks: tkRows.map(mapTaskRow),
    approvals: apRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      origin: String(r["origin"]) as Approval["origin"],
      title: String(r["title"]),
      agentId: String(r["agent_id"]),
      kind: String(r["kind"]),
      summary: String(r["summary"]),
      impact: String(r["impact"]) as Approval["impact"],
      state: String(r["state"]) as Approval["state"],
      createdAt: String(r["created_at"]),
      ...(r["note"] ? { note: String(r["note"]) } : {}),
      ...(r["metadata_json"] ? { metadata: JSON.parse(String(r["metadata_json"])) as Approval["metadata"] } : {}),
    })),
    automations: auRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      origin: String(r["origin"]) as Automation["origin"],
      name: String(r["name"]),
      trigger: String(r["trigger_text"]),
      agentId: String(r["agent_id"]),
      enabled: Boolean(r["enabled"]),
      ...(r["last_run"] ? { lastRun: String(r["last_run"]) } : {}),
    })),
    knowledge: knRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      origin: String(r["origin"]) as KnowledgeSource["origin"],
      title: String(r["title"]),
      type: String(r["type"]) as KnowledgeSource["type"],
      scope: String(r["scope"]),
      ...(r["content"] ? { content: String(r["content"]) } : {}),
      updatedAt: String(r["updated_at"]),
    })),
    activity: acRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      origin: String(r["origin"]) as Activity["origin"],
      at: String(r["at"]),
      actor: String(r["actor"]),
      text: String(r["text"]),
    })),
    chat: chRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      role: String(r["role"]) as ChatMessage["role"],
      content: String(r["content"]),
      at: String(r["at"]),
      ...(r["agent_id"] ? { agentId: String(r["agent_id"]) } : {}),
    })),
    mails: mlRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      origin: String(r["origin"]) as MailItem["origin"],
      ...(r["external_id"] ? { externalId: String(r["external_id"]) } : {}),
      fromName: String(r["from_name"]),
      fromEmail: String(r["from_email"]),
      subject: String(r["subject"]),
      body: String(r["body"]),
      receivedAt: String(r["received_at"]),
      status: String(r["status"]) as MailItem["status"],
      ...(r["assigned_agent_id"] ? { assignedAgentId: String(r["assigned_agent_id"]) } : {}),
      ...(r["client_id"] ? { clientId: String(r["client_id"]) } : {}),
      ...(r["project_id"] ? { projectId: String(r["project_id"]) } : {}),
      ...(r["approval_id"] ? { approvalId: String(r["approval_id"]) } : {}),
      ...(r["triage_summary"] ? { triageSummary: String(r["triage_summary"]) } : {}),
      ...(r["draft_reply"] ? { draftReply: String(r["draft_reply"]) } : {}),
    })),
    heartbeats: hbRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      agentId: String(r["agent_id"]),
      trigger: String(r["trigger_text"]),
      status: String(r["status"]) as Heartbeat["status"],
      summary: String(r["summary"]),
      startedAt: String(r["started_at"]),
      ...(r["finished_at"] ? { finishedAt: String(r["finished_at"]) } : {}),
    })),
    usageLogs: usRows.map((r) => ({
      id: String(r["id"]),
      companyId: String(r["company_id"]),
      ...(r["agent_id"] ? { agentId: String(r["agent_id"]) } : {}),
      provider: String(r["provider"]),
      model: String(r["model"]),
      tokens: Number(r["tokens"]),
      costEur: Number(r["cost_eur"]),
      createdAt: String(r["created_at"]),
    })),
  };
}
