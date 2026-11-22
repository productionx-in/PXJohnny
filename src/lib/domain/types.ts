/** Domain model. Every record is company-scoped via `companyId` so the app can host multiple workspaces (Production X today, INFYN Group companies later). */
export type ID = string;
export type DataOrigin = "demo" | "connected";

export interface Company { id: ID; name: string; slug: string; group: string; status: "active" | "planned"; }

export type ProviderId = "openai" | "anthropic" | "google";
export type AgentStatus = "active" | "idle" | "paused" | "draft";
export type ApprovalPolicy = "always" | "external_only" | "high_impact" | "never";

export interface ModelConfig { provider: ProviderId; model: string; temperature: number; maxTokens: number; }
export interface AgentRun { id: ID; startedAt: string; durationSec: number; status: "succeeded" | "failed" | "awaiting_approval"; summary: string; tokens: number; costEur: number; }

export interface Agent {
  id: ID; companyId: ID; origin: DataOrigin;
  name: string; role: string; departmentId: ID; isOrchestrator: boolean;
  instructions: string; model: ModelConfig; tools: string[]; knowledgeScope: string[];
  approvalPolicy: ApprovalPolicy; status: AgentStatus; runs: AgentRun[]; updatedAt: string;
}

export interface Department { id: ID; companyId: ID; origin: DataOrigin; name: string; lead: string; description: string; }

export interface Client { id: ID; companyId: ID; origin: DataOrigin; name: string; industry: string; contact: string; email: string; status: "lead" | "active" | "paused" | "churned"; }

export type ProjectStatus = "planning" | "in_progress" | "review" | "done";
export interface Project { id: ID; companyId: ID; origin: DataOrigin; name: string; clientId: ID; status: ProjectStatus; budgetEur: number; dueDate: string; ownerAgentId?: ID; }

export type TaskStatus = "todo" | "in_progress" | "blocked" | "done";
export interface Task { id: ID; companyId: ID; origin: DataOrigin; title: string; projectId: ID; assignee: string; status: TaskStatus; priority: "low" | "medium" | "high"; dueDate: string; }

export type ApprovalState = "pending" | "approved" | "rejected" | "changes_requested";
export interface Approval { id: ID; companyId: ID; origin: DataOrigin; title: string; agentId: ID; kind: string; summary: string; impact: "low" | "medium" | "high"; state: ApprovalState; createdAt: string; note?: string | undefined; }

export interface Automation { id: ID; companyId: ID; origin: DataOrigin; name: string; trigger: string; agentId: ID; enabled: boolean; lastRun?: string; }

export interface KnowledgeSource { id: ID; companyId: ID; origin: DataOrigin; title: string; type: "document" | "playbook" | "brand" | "sop"; scope: string; updatedAt: string; }

export interface Activity { id: ID; companyId: ID; origin: DataOrigin; at: string; actor: string; text: string; }

export interface ChatMessage { id: ID; companyId: ID; role: "user" | "assistant" | "system"; content: string; at: string; agentId?: ID; }
