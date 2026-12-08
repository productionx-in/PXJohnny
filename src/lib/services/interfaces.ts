import type { Agent, Approval, ApprovalState, ChatMessage, Client, ID, Project, ProviderId, Task } from "@/lib/domain/types";

/** Generic company-scoped repository. */
export interface Repository<T extends { id: ID; companyId: ID }> {
  list(companyId: ID): Promise<T[]>;
  create(input: Omit<T, "id">): Promise<T>;
  update(id: ID, patch: Partial<T>): Promise<T>;
  remove(id: ID): Promise<void>;
}

export interface DataServices {
  agents: Repository<Agent>;
  clients: Repository<Client>;
  projects: Repository<Project>;
  tasks: Repository<Task>;
  approvals: Repository<Approval> & { decide(id: ID, state: ApprovalState, note?: string): Promise<Approval> };
}

export interface CompletionRequest {
  companyId: ID;
  agentId?: ID;
  provider: ProviderId;
  model: string;
  messages: Pick<ChatMessage, "role" | "content">[];
}
export interface CompletionResult {
  content: string;
  mode: "demo" | "connected";
  tokens?: number;
}

/** Provider-independent AI interface. */
export interface AIProvider {
  complete(req: CompletionRequest): Promise<CompletionResult>;
}

export const PROVIDERS: { id: ProviderId; label: string; models: string[]; envVar: string }[] = [
  { id: "claude-cli", label: "Claude CLI (Local)", models: ["claude-sonnet-4", "claude-opus-4", "claude-haiku-4"], envVar: "CLAUDE_CLI" },
  { id: "ollama", label: "Ollama (Local LLM)", models: ["llama3.3:70b", "qwen2.5-coder:32b", "llama3.2:latest"], envVar: "OLLAMA_BASE_URL" },
  { id: "anthropic", label: "Anthropic", models: ["claude-opus-4", "claude-sonnet-4", "claude-haiku-4"], envVar: "ANTHROPIC_API_KEY" },
  { id: "openai", label: "OpenAI", models: ["gpt-5", "gpt-5-mini", "gpt-4.1"], envVar: "OPENAI_API_KEY" },
  { id: "google", label: "Google", models: ["gemini-2.5-pro", "gemini-2.5-flash"], envVar: "GOOGLE_AI_API_KEY" },
];

export const AVAILABLE_TOOLS = [
  "omnibridge",
  "gmail_imap",
  "home_assistant",
  "web_search",
  "crm_read",
  "crm_write",
  "email_draft",
  "calendar",
  "docs_read",
  "docs_write",
  "analytics_read",
  "finance_read",
  "asset_library",
  "task_create",
];
