import type { Activity, Agent, AgentRun, Approval, Automation, Client, Company, Department, KnowledgeSource, MailItem, Project, Task } from "@/lib/domain/types";

export const COMPANIES: Company[] = [
  { id: "co_px", name: "Production X", slug: "production-x", group: "INFYN Group", status: "active" },
  { id: "co_infyn", name: "INFYN Group (planned)", slug: "infyn", group: "INFYN Group", status: "planned" },
];
const C = "co_px";
const o = "local" as const;
const d = (offsetDays: number) => new Date(Date.UTC(2026, 10, 22 + offsetDays, 9)).toISOString();

export const seedDepartments: Department[] = [
  { id: "dep_exec", companyId: C, origin: o, name: "Executive Office", lead: "Chief (Jarvis)", description: "Orchestrates all departments, routes tasks, and enforces approval gates." },
  { id: "dep_growth", companyId: C, origin: o, name: "Sales (Lead-to-Close & Cold Mail)", lead: "Sales Agent", description: "Lead intake, prospect research, cold outreach, follow-ups, and proposals." },
  { id: "dep_creative", companyId: C, origin: o, name: "Content & Video Studio", lead: "Creative Director", description: "HyperFrames, GSAP, claude-video-effects, and 3D/Blender rendering via OmniBridge." },
  { id: "dep_mkt", companyId: C, origin: o, name: "Social Media", lead: "Social Media Strategist", description: "IG Reels beat sheets, captions, scheduling, and channel growth." },
  { id: "dep_eng", companyId: C, origin: o, name: "Engineering & Web", lead: "QA Reviewer", description: "Frontend Design, UI UX Pro Max, and Docker-sandboxed verification via OmniBridge." },
  { id: "dep_ops", companyId: C, origin: o, name: "Operations", lead: "Business Controller", description: "Budgets, margins, invoicing, and usage telemetry." },
  { id: "dep_personal", companyId: C, origin: o, name: "Personal & Smart Home", lead: "Personal Chief of Staff", description: "Private personal assistant and Home Assistant control (isolated personal-brain/)." },
];

const runs = (seed: number): AgentRun[] =>
  Array.from({ length: 4 }, (_, i) => ({
    id: `run_${seed}_${i}`,
    startedAt: d(-i - seed * 0.1),
    durationSec: 18 + ((seed * 13 + i * 7) % 60),
    status: i === 1 && seed % 2 ? "awaiting_approval" : "succeeded",
    summary: ["Compiled weekly brief", "Drafted client follow-up", "Analysed campaign data", "Prepared status summary"][i]!,
    tokens: 1100 + seed * 240 + i * 120,
    costEur: 0,
  }));

const agent = (p: Partial<Agent> & Pick<Agent, "id" | "name" | "role" | "departmentId">, seed: number): Agent => ({
  companyId: C,
  origin: o,
  isOrchestrator: false,
  brainScope: "company",
  instructions: `You are ${p.name} for Production X. Work from the Company Brain and escalate any external action for human approval.`,
  model: { provider: "claude-cli", model: "claude-sonnet-4", tier: "balanced", temperature: 0.4, maxTokens: 4000 },
  tools: ["docs_read"],
  knowledgeScope: ["Company handbook"],
  approvalPolicy: "external_only",
  status: "active",
  runs: runs(seed),
  updatedAt: d(-seed),
  ...p,
});

export const seedAgents: Agent[] = [
  agent({ id: "ag_orch", name: "Chief (Jarvis)", role: "Executive Orchestrator: routes requests across all 5 business departments and enforces approval gates.", departmentId: "dep_exec", isOrchestrator: true, model: { provider: "claude-cli", model: "claude-opus-4", tier: "heavy", temperature: 0.2, maxTokens: 8000 }, tools: ["task_create", "docs_read", "analytics_read"], knowledgeScope: ["All company knowledge"], approvalPolicy: "high_impact" }, 1),
  agent({ id: "ag_sales", name: "Sales Agent", role: "Lead-to-Close: prospect research, cold outreach, reply drafts, follow-ups, and proposals.", departmentId: "dep_growth", tools: ["gmail_imap", "crm_read", "crm_write", "email_draft", "calendar"], knowledgeScope: ["Pricing playbook", "Sales SOP"], approvalPolicy: "always" }, 2),
  agent({ id: "ag_creative", name: "Creative Director", role: "Content & Video Studio: HyperFrames, GSAP, video-effects, and 3D/Blender via OmniBridge.", departmentId: "dep_creative", tools: ["omnibridge", "asset_library", "docs_write"], knowledgeScope: ["Brand guidelines", "Video studio skills"], model: { provider: "claude-cli", model: "claude-opus-4", tier: "heavy", temperature: 0.7, maxTokens: 6000 } }, 3),
  agent({ id: "ag_mkt", name: "Social Media Strategist", role: "IG Reels beat sheets (/ig-reel), captions (/ig-caption), and channel growth.", departmentId: "dep_mkt", tools: ["analytics_read", "docs_write", "web_search"], knowledgeScope: ["Brand guidelines", "IG skill templates"], approvalPolicy: "external_only" }, 4),
  agent({ id: "ag_qa", name: "QA Reviewer", role: "Engineering & Web: Frontend Design, UI UX Pro Max, and sandboxed code verification via OmniBridge.", departmentId: "dep_eng", tools: ["omnibridge", "docs_read", "task_create"], knowledgeScope: ["Engineering SOPs"], model: { provider: "claude-cli", model: "claude-sonnet-4", tier: "balanced", temperature: 0.2, maxTokens: 6000 }, approvalPolicy: "never" }, 5),
  agent({ id: "ag_controller", name: "Business Controller", role: "Operations: budget tracking, margin analysis, and usage telemetry.", departmentId: "dep_ops", tools: ["finance_read", "analytics_read"], knowledgeScope: ["Finance SOPs", "Rate card"], approvalPolicy: "always", model: { provider: "claude-cli", model: "claude-haiku-4", tier: "fast", temperature: 0.1, maxTokens: 4000 } }, 6),
  agent({ id: "ag_personal", name: "Personal Chief of Staff", role: "Private scheduling, reminders, and personal notes (isolated personal-brain/ only).", departmentId: "dep_personal", brainScope: "personal", instructions: "You are the Personal Chief of Staff. Read ONLY ./personal-brain/ and never mix personal context with client work.", tools: ["calendar", "docs_read"], knowledgeScope: ["Personal brain"], approvalPolicy: "external_only", model: { provider: "claude-cli", model: "claude-sonnet-4", tier: "balanced", temperature: 0.4, maxTokens: 4000 } }, 7),
  agent({ id: "ag_home", name: "Smart Home Controller", role: "Home Assistant control: lights/AC execute immediately; door locks, alarms, and power cutoffs require approval.", departmentId: "dep_personal", brainScope: "personal", instructions: "You control Home Assistant devices. Execute low-risk actions (lights, AC, reminders) immediately; ALWAYS queue physical security actions (door locks, alarms, power cutoffs) for approval.", tools: ["home_assistant"], knowledgeScope: ["Personal brain", "Home Assistant devices"], approvalPolicy: "high_impact", model: { provider: "claude-cli", model: "claude-haiku-4", tier: "fast", temperature: 0.1, maxTokens: 2000 } }, 8),
];

export const seedClients: Client[] = [
  { id: "cl_1", companyId: C, origin: o, name: "Nordlicht Studios", industry: "Media", contact: "Lena Vogt", email: "lena@example.com", status: "active" },
  { id: "cl_2", companyId: C, origin: o, name: "Halcyon Foods", industry: "FMCG", contact: "Marco Ruiz", email: "marco@example.com", status: "active" },
  { id: "cl_3", companyId: C, origin: o, name: "Vantage Mobility", industry: "Automotive", contact: "Aiko Tanaka", email: "aiko@example.com", status: "lead" },
];

export const seedProjects: Project[] = [
  { id: "pr_1", companyId: C, origin: o, name: "Spring Brand Film", clientId: "cl_1", status: "in_progress", budgetEur: 48000, dueDate: d(18).slice(0, 10), ownerAgentId: "ag_creative" },
  { id: "pr_2", companyId: C, origin: o, name: "Product Launch Campaign", clientId: "cl_2", status: "planning", budgetEur: 32000, dueDate: d(30).slice(0, 10), ownerAgentId: "ag_mkt" },
  { id: "pr_3", companyId: C, origin: o, name: "Pitch: EV Platform", clientId: "cl_3", status: "review", budgetEur: 6000, dueDate: d(5).slice(0, 10), ownerAgentId: "ag_sales" },
];

export const seedTasks: Task[] = [
  { id: "tk_1", companyId: C, origin: o, title: "Render 3D Blender product shot via OmniBridge", projectId: "pr_1", assignee: "Creative Director", status: "queued_for_local_worker", priority: "high", dueDate: d(3).slice(0, 10), executionTarget: "local_worker", requiredTools: ["omnibridge"] },
  { id: "tk_2", companyId: C, origin: o, title: "Run sandboxed code verification", projectId: "pr_1", assignee: "QA Reviewer", status: "todo", priority: "medium", dueDate: d(6).slice(0, 10), executionTarget: "local_worker", requiredTools: ["omnibridge"] },
  { id: "tk_3", companyId: C, origin: o, title: "IG Reel beat sheet & caption draft", projectId: "pr_2", assignee: "Social Media Strategist", status: "todo", priority: "medium", dueDate: d(9).slice(0, 10), executionTarget: "cloud" },
  { id: "tk_4", companyId: C, origin: o, title: "Budget sign-off", projectId: "pr_2", assignee: "Business Controller", status: "blocked", priority: "high", dueDate: d(2).slice(0, 10), executionTarget: "cloud" },
  { id: "tk_5", companyId: C, origin: o, title: "Pitch deck review", projectId: "pr_3", assignee: "Chief (Jarvis)", status: "done", priority: "high", dueDate: d(-1).slice(0, 10), executionTarget: "cloud" },
];

export const seedApprovals: Approval[] = [
  { id: "ap_1", companyId: C, origin: o, title: "Send proposal to Vantage Mobility", agentId: "ag_sales", kind: "External email", summary: "Proposal v2 with revised rate card, 3 deliverables, €6,000 pitch fee.", impact: "high", state: "pending", requiresApproval: true, createdAt: d(-0.1) },
  { id: "ap_2", companyId: C, origin: o, title: "Approve Q1 campaign budget split", agentId: "ag_controller", kind: "Budget change", summary: "Reallocate €4,500 from paid social to production for Halcyon launch.", impact: "medium", state: "pending", requiresApproval: true, createdAt: d(-0.4) },
  { id: "ap_3", companyId: C, origin: o, title: "Publish IG Reel to client account", agentId: "ag_mkt", kind: "Social post", summary: "15s HyperFrames launch reel + /ig-caption copy ready for publishing.", impact: "high", state: "pending", requiresApproval: true, createdAt: d(-0.7) },
  { id: "ap_4", companyId: C, origin: o, title: "Arm front-door night lock & perimeter alarm", agentId: "ag_home", kind: "Physical security", summary: "Smart Home Controller requests confirmation before locking front door and arming alarm.", impact: "high", state: "pending", requiresApproval: true, createdAt: d(-0.9) },
];

export const seedAutomations: Automation[] = [
  { id: "au_1", companyId: C, origin: o, name: "Lead-to-Close Pipeline", trigger: "Mail Inbox -> prospect research -> outreach/reply draft -> follow-up -> proposal -> Approval", agentId: "ag_sales", enabled: true, lastRun: d(-1) },
  { id: "au_2", companyId: C, origin: o, name: "Content & Video Studio Pipeline", trigger: "Raw video/idea -> /ig-reel beat sheet -> HyperFrames + video-effects render -> /ig-caption -> Approval", agentId: "ag_creative", enabled: true, lastRun: d(-2) },
  { id: "au_3", companyId: C, origin: o, name: "Morning Chief Briefing", trigger: "Schedule · Daily 08:00", agentId: "ag_orch", enabled: true, lastRun: d(-0.5) },
  { id: "au_4", companyId: C, origin: o, name: "Budget overrun alert", trigger: "Finance · project > 90% budget", agentId: "ag_controller", enabled: true, lastRun: d(-1) },
];

export const seedKnowledge: KnowledgeSource[] = [
  { id: "kn_1", companyId: C, origin: o, title: "Agency Playbook", type: "document", scope: "company-brain", updatedAt: d(-12) },
  { id: "kn_2", companyId: C, origin: o, title: "Brand guidelines", type: "brand", scope: "company-brain", updatedAt: d(-30) },
  { id: "kn_3", companyId: C, origin: o, title: "Sales & Cold Mail SOP", type: "playbook", scope: "company-brain", updatedAt: d(-8) },
  { id: "kn_4", companyId: C, origin: o, title: "Personal Notes & Home Routines", type: "sop", scope: "personal-brain", updatedAt: d(-4) },
];

export const seedActivity: Activity[] = [
  { id: "ac_1", companyId: C, origin: o, at: d(-0.05), actor: "Sales Agent", text: "Queued proposal email to Vantage Mobility for approval" },
  { id: "ac_2", companyId: C, origin: o, at: d(-0.3), actor: "Creative Director", text: "Queued 3D Blender product shot for OmniBridge local worker" },
  { id: "ac_3", companyId: C, origin: o, at: d(-0.6), actor: "Smart Home Controller", text: "Queued physical security action (door lock + alarm) for approval" },
  { id: "ac_4", companyId: C, origin: o, at: d(-1.2), actor: "Chief (Jarvis)", text: "Synchronized 5 business departments and personal brain guardrails" },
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
