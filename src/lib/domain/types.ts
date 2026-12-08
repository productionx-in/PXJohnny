/** Domain model combining Paperclip's core framing (workspaces, departments, agents, tasks, approvals, heartbeats, company_brain, usage_logs) with Production X operations. */
export type ID = string;
export type DataOrigin = "local" | "cloud" | "connected" | "demo";
export type RuntimeMode = "local" | "cloud";

export interface Company {
  id: ID;
  name: string;
  slug: string;
  group: string;
  status: "active" | "planned";
}

export type ProviderId = "claude-cli" | "ollama" | "openai" | "anthropic" | "google";
export type ModelTier = "fast" | "balanced" | "heavy";
export type AgentStatus = "active" | "idle" | "paused" | "draft";
export type ApprovalPolicy = "always" | "external_only" | "high_impact" | "never";
export type BrainScope = "company" | "personal";

export interface ModelConfig {
  provider: ProviderId;
  model: string;
  tier?: ModelTier | undefined;
  temperature: number;
  maxTokens: number;
}

export interface AgentRun {
  id: ID;
  startedAt: string;
  durationSec: number;
  status: "succeeded" | "failed" | "awaiting_approval";
  summary: string;
  tokens: number;
  costEur: number;
}

export interface Agent {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  name: string;
  role: string;
  departmentId: ID;
  isOrchestrator: boolean;
  instructions: string;
  model: ModelConfig;
  tools: string[];
  knowledgeScope: string[];
  brainScope?: BrainScope | undefined;
  approvalPolicy: ApprovalPolicy;
  status: AgentStatus;
  runs: AgentRun[];
  updatedAt: string;
}

export interface Department {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  name: string;
  lead: string;
  description: string;
}

export interface Client {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  name: string;
  industry: string;
  contact: string;
  email: string;
  status: "lead" | "active" | "paused" | "churned";
}

export type ProjectStatus = "planning" | "in_progress" | "review" | "done";
export interface Project {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  name: string;
  clientId: ID;
  status: ProjectStatus;
  budgetEur: number;
  dueDate: string;
  ownerAgentId?: ID | undefined;
}

export type TaskStatus = "todo" | "in_progress" | "blocked" | "queued_for_local_worker" | "done";
export type ExecutionTarget = "cloud" | "local_worker";
export interface Task {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  title: string;
  projectId: ID;
  assignee: string;
  status: TaskStatus;
  priority: "low" | "medium" | "high";
  dueDate: string;
  executionTarget?: ExecutionTarget | undefined;
  requiredTools?: string[] | undefined;
  prompt?: string | undefined;
  workerOutput?: string | undefined;
}

export type ApprovalState = "pending" | "approved" | "rejected" | "changes_requested";
export interface ApprovalMailMetadata {
  kind: "mail_reply";
  toEmail: string;
  toName: string;
  subject: string;
  body: string;
  mailId?: ID | undefined;
  projectId?: ID | undefined;
}
export interface Approval {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  title: string;
  agentId: ID;
  kind: string;
  summary: string;
  impact: "low" | "medium" | "high";
  state: ApprovalState;
  requiresApproval?: boolean | undefined;
  createdAt: string;
  note?: string | undefined;
  metadata?: ApprovalMailMetadata | undefined;
}

export interface Automation {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  name: string;
  trigger: string;
  agentId: ID;
  enabled: boolean;
  lastRun?: string | undefined;
}

export interface KnowledgeSource {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  title: string;
  type: "document" | "playbook" | "brand" | "sop";
  scope: string;
  content?: string | undefined;
  updatedAt: string;
}

export interface Activity {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  at: string;
  actor: string;
  text: string;
}

export interface ChatMessage {
  id: ID;
  companyId: ID;
  role: "user" | "assistant" | "system";
  content: string;
  at: string;
  agentId?: ID | undefined;
}

export type MailStatus = "unread" | "triaged" | "awaiting_approval" | "replied" | "archived";
export interface MailItem {
  id: ID;
  companyId: ID;
  origin: DataOrigin;
  externalId?: string | undefined;
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
  receivedAt: string;
  status: MailStatus;
  assignedAgentId?: ID | undefined;
  clientId?: ID | undefined;
  projectId?: ID | undefined;
  approvalId?: ID | undefined;
  triageSummary?: string | undefined;
  draftReply?: string | undefined;
}

export interface Heartbeat {
  id: ID;
  companyId: ID;
  agentId: ID;
  trigger: string;
  status: "running" | "succeeded" | "failed";
  summary: string;
  startedAt: string;
  finishedAt?: string | undefined;
}

export interface UsageLog {
  id: ID;
  companyId: ID;
  agentId?: ID | undefined;
  provider: string;
  model: string;
  tokens: number;
  costEur: number;
  createdAt: string;
}
