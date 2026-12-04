import type { Activity, Agent, AgentRun, Approval, Automation, Client, Company, Department, KnowledgeSource, MailItem, Project, Task } from "@/lib/domain/types";

/** DEMO DATA — clearly fictional seed records for Production X. Every record carries origin: "demo". */
export const COMPANIES: Company[] = [
  { id: "co_px", name: "Production X", slug: "production-x", group: "INFYN Group", status: "active" },
  { id: "co_infyn", name: "INFYN Group (planned)", slug: "infyn", group: "INFYN Group", status: "planned" },
];
const C = "co_px";
const o = "demo" as const;
const d = (offsetDays: number) => new Date(Date.UTC(2026, 10, 22 + offsetDays, 9)).toISOString();

export const seedDepartments: Department[] = [
  { id: "dep_exec", companyId: C, origin: o, name: "Executive Office", lead: "Executive Agent", description: "Strategy, prioritisation and cross-department orchestration." },
  { id: "dep_growth", companyId: C, origin: o, name: "Growth & Sales", lead: "Sales Agent", description: "Pipeline, proposals and client acquisition." },
  { id: "dep_mkt", companyId: C, origin: o, name: "Marketing", lead: "Marketing Strategist", description: "Positioning, campaigns and channel planning." },
  { id: "dep_creative", companyId: C, origin: o, name: "Creative", lead: "Creative Director", description: "Concepts, brand systems and production quality." },
  { id: "dep_ops", companyId: C, origin: o, name: "Finance & Ops", lead: "Business Controller", description: "Budgets, margins, invoicing and reporting." },
  { id: "dep_insight", companyId: C, origin: o, name: "Insights", lead: "Research Agent", description: "Market, competitor and audience research." },
];

const runs = (seed: number): AgentRun[] =>
  Array.from({ length: 5 }, (_, i) => ({
    id: `run_${seed}_${i}`,
    startedAt: d(-i - seed * 0.1),
    durationSec: 20 + ((seed * 13 + i * 7) % 90),
    status: i === 1 && seed % 2 ? "awaiting_approval" : i === 3 && seed % 3 === 0 ? "failed" : "succeeded",
    summary: ["Compiled weekly brief", "Drafted client follow-up", "Analysed campaign data", "Updated knowledge notes", "Prepared status summary"][i]!,
    tokens: 1200 + seed * 300 + i * 140,
    costEur: 0,
  }));

const agent = (p: Partial<Agent> & Pick<Agent, "id" | "name" | "role" | "departmentId">, seed: number): Agent => ({
  companyId: C, origin: o, isOrchestrator: false,
  instructions: `You are the ${p.name} for Production X. Work from the Company Brain, cite sources and escalate anything client-facing for approval.`,
  model: { provider: "anthropic", model: "claude-sonnet-4", temperature: 0.4, maxTokens: 4000 },
  tools: ["docs_read"], knowledgeScope: ["Company handbook"], approvalPolicy: "external_only", status: "active",
  runs: runs(seed), updatedAt: d(-seed), ...p,
});

export const seedAgents: Agent[] = [
  agent({ id: "ag_orch", name: "Executive Orchestrator", role: "Routes requests to specialist agents, merges results and enforces approval policies.", departmentId: "dep_exec", isOrchestrator: true, model: { provider: "openai", model: "gpt-5", temperature: 0.2, maxTokens: 8000 }, tools: ["task_create", "docs_read", "analytics_read"], knowledgeScope: ["All company knowledge"], approvalPolicy: "high_impact" }, 1),
  agent({ id: "ag_research", name: "Research Agent", role: "Market, competitor and audience research.", departmentId: "dep_insight", tools: ["web_search", "docs_read", "docs_write"], knowledgeScope: ["Market reports", "Client briefs"], approvalPolicy: "never", model: { provider: "google", model: "gemini-2.5-pro", temperature: 0.3, maxTokens: 6000 } }, 2),
  agent({ id: "ag_sales", name: "Sales Agent", role: "Qualifies leads, drafts proposals and follow-ups.", departmentId: "dep_growth", tools: ["crm_read", "crm_write", "email_draft", "calendar"], knowledgeScope: ["Pricing playbook", "Case studies"], approvalPolicy: "always" }, 3),
  agent({ id: "ag_mkt", name: "Marketing Strategist", role: "Campaign strategy, channel plans and messaging.", departmentId: "dep_mkt", tools: ["analytics_read", "docs_write", "web_search"], knowledgeScope: ["Brand guidelines", "Campaign archive"], status: "idle" }, 4),
  agent({ id: "ag_creative", name: "Creative Director", role: "Concept development and creative quality review.", departmentId: "dep_creative", tools: ["asset_library", "docs_write"], knowledgeScope: ["Brand guidelines", "Moodboards"], model: { provider: "anthropic", model: "claude-opus-4", temperature: 0.8, maxTokens: 6000 } }, 5),
  agent({ id: "ag_controller", name: "Business Controller", role: "Budget tracking, margin analysis and invoicing prep.", departmentId: "dep_ops", tools: ["finance_read", "analytics_read"], knowledgeScope: ["Finance SOPs", "Rate card"], approvalPolicy: "always", model: { provider: "openai", model: "gpt-5-mini", temperature: 0.1, maxTokens: 4000 } }, 6),
  agent({ id: "ag_exec", name: "Executive Agent", role: "Leadership briefings, priorities and decision memos.", departmentId: "dep_exec", tools: ["docs_read", "calendar", "analytics_read"], knowledgeScope: ["Leadership notes", "Quarterly goals"], status: "paused" }, 7),
];

export const seedClients: Client[] = [
  { id: "cl_1", companyId: C, origin: o, name: "Nordlicht Studios (demo)", industry: "Media", contact: "Lena Vogt", email: "lena@example.com", status: "active" },
  { id: "cl_2", companyId: C, origin: o, name: "Halcyon Foods (demo)", industry: "FMCG", contact: "Marco Ruiz", email: "marco@example.com", status: "active" },
  { id: "cl_3", companyId: C, origin: o, name: "Vantage Mobility (demo)", industry: "Automotive", contact: "Aiko Tanaka", email: "aiko@example.com", status: "lead" },
];

export const seedProjects: Project[] = [
  { id: "pr_1", companyId: C, origin: o, name: "Spring Brand Film", clientId: "cl_1", status: "in_progress", budgetEur: 48000, dueDate: d(18).slice(0, 10), ownerAgentId: "ag_creative" },
  { id: "pr_2", companyId: C, origin: o, name: "Product Launch Campaign", clientId: "cl_2", status: "planning", budgetEur: 32000, dueDate: d(30).slice(0, 10), ownerAgentId: "ag_mkt" },
  { id: "pr_3", companyId: C, origin: o, name: "Pitch: EV Platform", clientId: "cl_3", status: "review", budgetEur: 6000, dueDate: d(5).slice(0, 10), ownerAgentId: "ag_sales" },
];

export const seedTasks: Task[] = [
  { id: "tk_1", companyId: C, origin: o, title: "Finalise film treatment", projectId: "pr_1", assignee: "Creative Director", status: "in_progress", priority: "high", dueDate: d(3).slice(0, 10) },
  { id: "tk_2", companyId: C, origin: o, title: "Location shortlist", projectId: "pr_1", assignee: "Research Agent", status: "todo", priority: "medium", dueDate: d(6).slice(0, 10) },
  { id: "tk_3", companyId: C, origin: o, title: "Channel mix proposal", projectId: "pr_2", assignee: "Marketing Strategist", status: "todo", priority: "medium", dueDate: d(9).slice(0, 10) },
  { id: "tk_4", companyId: C, origin: o, title: "Budget sign-off", projectId: "pr_2", assignee: "Business Controller", status: "blocked", priority: "high", dueDate: d(2).slice(0, 10) },
  { id: "tk_5", companyId: C, origin: o, title: "Pitch deck review", projectId: "pr_3", assignee: "Executive Agent", status: "done", priority: "high", dueDate: d(-1).slice(0, 10) },
];

export const seedApprovals: Approval[] = [
  { id: "ap_1", companyId: C, origin: o, title: "Send proposal to Vantage Mobility", agentId: "ag_sales", kind: "External email", summary: "Proposal v2 with revised rate card, 3 deliverables, €6,000 pitch fee.", impact: "high", state: "pending", createdAt: d(-0.1) },
  { id: "ap_2", companyId: C, origin: o, title: "Approve Q1 campaign budget split", agentId: "ag_controller", kind: "Budget change", summary: "Reallocate €4,500 from paid social to production for Halcyon launch.", impact: "medium", state: "pending", createdAt: d(-0.4) },
  { id: "ap_3", companyId: C, origin: o, title: "Publish moodboard to client portal", agentId: "ag_creative", kind: "Client-facing asset", summary: "12-frame moodboard for Spring Brand Film.", impact: "low", state: "pending", createdAt: d(-1) },
  { id: "ap_4", companyId: C, origin: o, title: "Weekly leadership brief", agentId: "ag_exec", kind: "Internal memo", summary: "Priorities for week 48.", impact: "low", state: "approved", createdAt: d(-2) },
];

export const seedAutomations: Automation[] = [
  { id: "au_1", companyId: C, origin: o, name: "Monday leadership brief", trigger: "Schedule · Mon 08:00", agentId: "ag_exec", enabled: true, lastRun: d(-6) },
  { id: "au_2", companyId: C, origin: o, name: "New lead qualification", trigger: "CRM · new lead", agentId: "ag_sales", enabled: false },
  { id: "au_3", companyId: C, origin: o, name: "Budget overrun alert", trigger: "Finance · project > 90% budget", agentId: "ag_controller", enabled: true, lastRun: d(-1) },
];

export const seedKnowledge: KnowledgeSource[] = [
  { id: "kn_1", companyId: C, origin: o, title: "Company handbook", type: "document", scope: "All agents", updatedAt: d(-12) },
  { id: "kn_2", companyId: C, origin: o, title: "Brand guidelines", type: "brand", scope: "Creative, Marketing", updatedAt: d(-30) },
  { id: "kn_3", companyId: C, origin: o, title: "Pricing playbook", type: "playbook", scope: "Sales, Controller", updatedAt: d(-8) },
  { id: "kn_4", companyId: C, origin: o, title: "Finance SOPs", type: "sop", scope: "Controller", updatedAt: d(-20) },
];

export const seedActivity: Activity[] = [
  { id: "ac_1", companyId: C, origin: o, at: d(-0.05), actor: "Sales Agent", text: "Queued proposal email to Vantage Mobility for approval" },
  { id: "ac_2", companyId: C, origin: o, at: d(-0.3), actor: "Business Controller", text: "Flagged budget reallocation on Product Launch Campaign" },
  { id: "ac_3", companyId: C, origin: o, at: d(-0.8), actor: "Creative Director", text: "Completed moodboard draft for Spring Brand Film" },
  { id: "ac_4", companyId: C, origin: o, at: d(-1.2), actor: "Research Agent", text: "Added competitor scan to Company Brain" },
];

export const seedMails: MailItem[] = [
  {
    id: "ml_1",
    companyId: C,
    origin: o,
    externalId: "seed_lead_1",
    fromName: "Aiko Tanaka",
    fromEmail: "aiko@vantagemobility.example",
    subject: "EV Platform Launch — Scope & Proposal Request",
    body: "Hi Production X,\n\nWe're preparing our EV platform launch for next month and need a 3-deliverable launch package (brand film, paid social kit, and launch microsite). Budget is €6,000 for the initial pitch phase.\n\nCan your team send over a proposal and timeline?\n\nThanks,\nAiko",
    receivedAt: d(-0.2),
    status: "unread",
  },
];
