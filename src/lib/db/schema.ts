import { boolean, doublePrecision, integer, pgTable, text } from "drizzle-orm/pg-core";

/**
 * Paperclip + Production X core schema (Drizzle ORM).
 * Supports Postgres (Supabase/Neon on Vercel) and SQLite (file:./local.db locally).
 */
export const workspaces = pgTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  groupName: text("group_name").notNull(),
  status: text("status").notNull(),
});

export const departments = pgTable("departments", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  name: text("name").notNull(),
  lead: text("lead").notNull(),
  description: text("description").notNull(),
});

export const agents = pgTable("agents", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  departmentId: text("department_id").notNull(),
  isOrchestrator: boolean("is_orchestrator").notNull().default(false),
  instructions: text("instructions").notNull(),
  modelJson: text("model_json").notNull(),
  toolsJson: text("tools_json").notNull(),
  knowledgeScopeJson: text("knowledge_scope_json").notNull(),
  approvalPolicy: text("approval_policy").notNull(),
  status: text("status").notNull(),
  runsJson: text("runs_json").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const clients = pgTable("clients", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  contact: text("contact").notNull(),
  email: text("email").notNull(),
  status: text("status").notNull(),
});

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  name: text("name").notNull(),
  clientId: text("client_id").notNull(),
  status: text("status").notNull(),
  budgetEur: integer("budget_eur").notNull(),
  dueDate: text("due_date").notNull(),
  ownerAgentId: text("owner_agent_id"),
});

export const tasks = pgTable("tasks", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  title: text("title").notNull(),
  projectId: text("project_id").notNull(),
  assignee: text("assignee").notNull(),
  status: text("status").notNull(),
  priority: text("priority").notNull(),
  dueDate: text("due_date").notNull(),
  executionTarget: text("execution_target").notNull().default("cloud"),
  requiredToolsJson: text("required_tools_json"),
  prompt: text("prompt"),
  workerOutput: text("worker_output"),
});

export const approvals = pgTable("approvals", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  title: text("title").notNull(),
  agentId: text("agent_id").notNull(),
  kind: text("kind").notNull(),
  summary: text("summary").notNull(),
  impact: text("impact").notNull(),
  state: text("state").notNull(),
  createdAt: text("created_at").notNull(),
  note: text("note"),
  metadataJson: text("metadata_json"),
});

export const automations = pgTable("automations", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  name: text("name").notNull(),
  triggerText: text("trigger_text").notNull(),
  agentId: text("agent_id").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  lastRun: text("last_run"),
});

export const heartbeats = pgTable("heartbeats", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  agentId: text("agent_id").notNull(),
  triggerText: text("trigger_text").notNull(),
  status: text("status").notNull(),
  summary: text("summary").notNull(),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
});

export const companyBrain = pgTable("company_brain", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  title: text("title").notNull(),
  type: text("type").notNull(),
  scope: text("scope").notNull(),
  content: text("content"),
  updatedAt: text("updated_at").notNull(),
});

export const usageLogs = pgTable("usage_logs", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  agentId: text("agent_id"),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  tokens: integer("tokens").notNull(),
  costEur: doublePrecision("cost_eur").notNull(),
  createdAt: text("created_at").notNull(),
});

export const mails = pgTable("mails", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  externalId: text("external_id"),
  fromName: text("from_name").notNull(),
  fromEmail: text("from_email").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  receivedAt: text("received_at").notNull(),
  status: text("status").notNull(),
  assignedAgentId: text("assigned_agent_id"),
  clientId: text("client_id"),
  projectId: text("project_id"),
  approvalId: text("approval_id"),
  triageSummary: text("triage_summary"),
  draftReply: text("draft_reply"),
});

export const chatMessages = pgTable("chat_messages", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  at: text("at").notNull(),
  agentId: text("agent_id"),
});

export const activityLogs = pgTable("activity_logs", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  origin: text("origin").notNull(),
  at: text("at").notNull(),
  actor: text("actor").notNull(),
  text: text("text").notNull(),
});

/** Unified DDL statements compatible with both SQLite and PostgreSQL. */
export const CORE_DDL_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL, group_name TEXT NOT NULL, status TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS departments (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, name TEXT NOT NULL, lead TEXT NOT NULL, description TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS agents (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, department_id TEXT NOT NULL, is_orchestrator INTEGER NOT NULL DEFAULT 0, instructions TEXT NOT NULL, model_json TEXT NOT NULL, tools_json TEXT NOT NULL, knowledge_scope_json TEXT NOT NULL, approval_policy TEXT NOT NULL, status TEXT NOT NULL, runs_json TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS clients (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, name TEXT NOT NULL, industry TEXT NOT NULL, contact TEXT NOT NULL, email TEXT NOT NULL, status TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, name TEXT NOT NULL, client_id TEXT NOT NULL, status TEXT NOT NULL, budget_eur INTEGER NOT NULL, due_date TEXT NOT NULL, owner_agent_id TEXT)`,
  `CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, title TEXT NOT NULL, project_id TEXT NOT NULL, assignee TEXT NOT NULL, status TEXT NOT NULL, priority TEXT NOT NULL, due_date TEXT NOT NULL, execution_target TEXT NOT NULL DEFAULT 'cloud', required_tools_json TEXT, prompt TEXT, worker_output TEXT)`,
  `CREATE TABLE IF NOT EXISTS approvals (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, title TEXT NOT NULL, agent_id TEXT NOT NULL, kind TEXT NOT NULL, summary TEXT NOT NULL, impact TEXT NOT NULL, state TEXT NOT NULL, created_at TEXT NOT NULL, note TEXT, metadata_json TEXT)`,
  `CREATE TABLE IF NOT EXISTS automations (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, name TEXT NOT NULL, trigger_text TEXT NOT NULL, agent_id TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1, last_run TEXT)`,
  `CREATE TABLE IF NOT EXISTS heartbeats (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, agent_id TEXT NOT NULL, trigger_text TEXT NOT NULL, status TEXT NOT NULL, summary TEXT NOT NULL, started_at TEXT NOT NULL, finished_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS company_brain (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, title TEXT NOT NULL, type TEXT NOT NULL, scope TEXT NOT NULL, content TEXT, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS usage_logs (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, agent_id TEXT, provider TEXT NOT NULL, model TEXT NOT NULL, tokens INTEGER NOT NULL, cost_eur REAL NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS mails (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, external_id TEXT, from_name TEXT NOT NULL, from_email TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, received_at TEXT NOT NULL, status TEXT NOT NULL, assigned_agent_id TEXT, client_id TEXT, project_id TEXT, approval_id TEXT, triage_summary TEXT, draft_reply TEXT)`,
  `CREATE TABLE IF NOT EXISTS chat_messages (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, at TEXT NOT NULL, agent_id TEXT)`,
  `CREATE TABLE IF NOT EXISTS activity_logs (id TEXT PRIMARY KEY, company_id TEXT NOT NULL, origin TEXT NOT NULL, at TEXT NOT NULL, actor TEXT NOT NULL, text TEXT NOT NULL)`,
];
