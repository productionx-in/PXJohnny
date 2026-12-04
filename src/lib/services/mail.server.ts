import type { ProviderId } from "@/lib/domain/types";
import { executeAgentCompletion } from "./ai.server";

export interface SyncedMailItem {
  externalId: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
  receivedAt: string;
}

export interface SyncMailResult {
  mode: "connected" | "demo";
  messages: SyncedMailItem[];
}

export interface LeadTriageInput {
  companyId: string;
  agentName?: string | undefined;
  instructions?: string | undefined;
  provider: ProviderId;
  model: string;
  temperature?: number | undefined;
  maxTokens?: number | undefined;
  mail: {
    fromName: string;
    fromEmail: string;
    subject: string;
    body: string;
  };
}

export interface LeadTriageResult {
  mode: "connected" | "demo";
  clientName: string;
  industry: string;
  projectName: string;
  budgetEur: number;
  summary: string;
  tasks: string[];
  draftReply: string;
}

export interface SendMailInput {
  toEmail: string;
  toName: string;
  subject: string;
  body: string;
}

export interface SendMailResult {
  sent: boolean;
  mode: "connected" | "demo";
  provider?: "resend" | "gmail" | undefined;
  detail: string;
}

function readEnv(name: string): string | undefined {
  const val = process.env[name]?.trim();
  return val ? val : undefined;
}

function parseFromHeader(raw: string): { fromName: string; fromEmail: string } {
  const match = raw.match(/^(?:"?([^"]*)"?\s)?<([^>]+)>$/);
  if (match) {
    return {
      fromName: (match[1] || match[2] || "Unknown").trim(),
      fromEmail: (match[2] || "").trim(),
    };
  }
  return { fromName: raw.trim() || "Unknown", fromEmail: raw.trim() };
}

function decodeBase64Url(data: string): string {
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf8");
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

function extractGmailBody(payload?: GmailPart): string {
  if (!payload) return "";
  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (payload.parts) {
    for (const part of payload.parts) {
      const text = extractGmailBody(part);
      if (text) return text;
    }
  }
  return payload.body?.data ? decodeBase64Url(payload.body.data) : "";
}

export async function syncInboxMessages(maxResults = 10): Promise<SyncMailResult> {
  const gmailToken = readEnv("GMAIL_ACCESS_TOKEN");
  if (!gmailToken) {
    return {
      mode: "demo",
      messages: [
        {
          externalId: `demo_sync_${Date.now()}`,
          fromName: "Nadia Vance",
          fromEmail: "nadia@solaris-energy.example",
          subject: "Q1 Product Launch & Brand Film Inquiry",
          body: "Hi Production X team,\n\nWe are launching our new grid-storage platform in Q1 and need a 60-second launch film plus social cutdowns and a campaign landing page. Target budget is around EUR 42,000 and we'd love to kick off next week.\n\nCould you share your availability and a rough scope?\n\nBest,\nNadia Vance",
          receivedAt: new Date().toISOString(),
        },
      ],
    };
  }

  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=in:inbox&maxResults=${Math.min(Math.max(maxResults, 1), 25)}`,
    { headers: { authorization: `Bearer ${gmailToken}` } },
  );
  if (!listRes.ok) {
    const errText = await listRes.text().catch(() => listRes.statusText);
    throw new Error(`Gmail sync error (${listRes.status}): ${errText.slice(0, 200)}`);
  }
  const listData = (await listRes.json()) as { messages?: { id: string }[] };
  const ids = listData.messages?.map((m) => m.id) ?? [];

  const detailed = await Promise.all(
    ids.map(async (id): Promise<SyncedMailItem | null> => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,
        { headers: { authorization: `Bearer ${gmailToken}` } },
      );
      if (!msgRes.ok) return null;
      const msg = (await msgRes.json()) as {
        id: string;
        snippet?: string;
        internalDate?: string;
        payload?: GmailPart & { headers?: { name: string; value: string }[] };
      };
      const headers = msg.payload?.headers ?? [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
      const { fromName, fromEmail } = parseFromHeader(getHeader("From"));
      const subject = getHeader("Subject") || "(No subject)";
      const body = extractGmailBody(msg.payload).trim() || msg.snippet || "";
      const receivedAt = msg.internalDate
        ? new Date(Number(msg.internalDate)).toISOString()
        : new Date().toISOString();
      return { externalId: msg.id, fromName, fromEmail, subject, body, receivedAt };
    }),
  );

  return {
    mode: "connected",
    messages: detailed.filter((m): m is SyncedMailItem => m !== null),
  };
}

function tryParseJson(raw: string): Record<string, unknown> | null {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function triageLeadEmail(input: LeadTriageInput): Promise<LeadTriageResult> {
  const prompt = [
    "Analyze this inbound client/lead email for Production X and return ONLY valid JSON with these exact keys:",
    `{ "clientName": string, "industry": string, "projectName": string, "budgetEur": number, "summary": string, "tasks": string[], "draftReply": string }`,
    "",
    `From: ${input.mail.fromName} <${input.mail.fromEmail}>`,
    `Subject: ${input.mail.subject}`,
    `Body:\n${input.mail.body}`,
  ].join("\n");

  const completion = await executeAgentCompletion({
    companyId: input.companyId,
    agentName: input.agentName ?? "Sales Agent",
    instructions:
      input.instructions ??
      "You qualify inbound agency leads, scope projects, propose 3 kickoff tasks, and draft a concise, professional reply.",
    provider: input.provider,
    model: input.model,
    temperature: input.temperature ?? 0.3,
    maxTokens: input.maxTokens ?? 1200,
    messages: [{ role: "user", content: prompt }],
  });

  const parsed = completion.mode === "connected" ? tryParseJson(completion.content) : null;
  const fallbackClient = input.mail.fromEmail.split("@")[1]?.split(".")[0]?.replace(/[-_]/g, " ") || input.mail.fromName;
  const clientName =
    typeof parsed?.["clientName"] === "string" && parsed["clientName"].trim()
      ? parsed["clientName"].trim()
      : `${fallbackClient.charAt(0).toUpperCase()}${fallbackClient.slice(1)}`;
  const industry =
    typeof parsed?.["industry"] === "string" && parsed["industry"].trim()
      ? parsed["industry"].trim()
      : "Agency Lead";
  const projectName =
    typeof parsed?.["projectName"] === "string" && parsed["projectName"].trim()
      ? parsed["projectName"].trim()
      : input.mail.subject.replace(/^(re:|fwd:)\s*/i, "").trim() || "New Client Inquiry";
  const budgetMatch = input.mail.body.match(/(?:eur|€|\$)\s?([\d,]+)/i);
  const parsedBudget =
    typeof parsed?.["budgetEur"] === "number" && Number.isFinite(parsed["budgetEur"])
      ? parsed["budgetEur"]
      : budgetMatch?.[1]
        ? Number(budgetMatch[1].replace(/,/g, ""))
        : 25000;
  const summary =
    typeof parsed?.["summary"] === "string" && parsed["summary"].trim()
      ? parsed["summary"].trim()
      : completion.mode === "connected"
        ? completion.content.slice(0, 320)
        : `Inbound lead from ${input.mail.fromName} regarding "${input.mail.subject}". Drafted reply and kickoff scope ready for approval.`;
  const tasks =
    Array.isArray(parsed?.["tasks"]) && parsed["tasks"].length > 0
      ? parsed["tasks"].filter((t): t is string => typeof t === "string" && Boolean(t.trim())).slice(0, 4)
      : [
          `Review brief & qualify scope for ${clientName}`,
          `Prepare proposal & timeline for ${projectName}`,
          `Schedule kickoff discovery call with ${input.mail.fromName}`,
        ];
  const draftReply =
    typeof parsed?.["draftReply"] === "string" && parsed["draftReply"].trim()
      ? parsed["draftReply"].trim()
      : `Hi ${input.mail.fromName.split(" ")[0] || "there"},\n\nThank you for reaching out to Production X regarding "${projectName}". We've reviewed your initial brief and would love to schedule a brief discovery call this week to align on scope, timeline, and deliverables.\n\nBest regards,\nProduction X Team`;

  return {
    mode: completion.mode,
    clientName,
    industry,
    projectName,
    budgetEur: Number.isFinite(parsedBudget) ? parsedBudget : 25000,
    summary,
    tasks,
    draftReply,
  };
}

export async function sendApprovedEmail(input: SendMailInput): Promise<SendMailResult> {
  const resendKey = readEnv("RESEND_API_KEY");
  if (resendKey) {
    const from = readEnv("RESEND_FROM_EMAIL") ?? "Production X <onboarding@resend.dev>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from,
        to: [`${input.toName} <${input.toEmail}>`],
        subject: input.subject,
        text: input.body,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`Resend error (${res.status}): ${errText.slice(0, 200)}`);
    }
    return { sent: true, mode: "connected", provider: "resend", detail: `Sent via Resend to ${input.toEmail}` };
  }

  const gmailToken = readEnv("GMAIL_ACCESS_TOKEN");
  if (gmailToken) {
    const rawMime = [
      `To: ${input.toName} <${input.toEmail}>`,
      `Subject: ${input.subject}`,
      "Content-Type: text/plain; charset=utf-8",
      "",
      input.body,
    ].join("\r\n");
    const encoded = Buffer.from(rawMime, "utf8")
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${gmailToken}`,
      },
      body: JSON.stringify({ raw: encoded }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`Gmail send error (${res.status}): ${errText.slice(0, 200)}`);
    }
    return { sent: true, mode: "connected", provider: "gmail", detail: `Sent via Gmail to ${input.toEmail}` };
  }

  return {
    sent: false,
    mode: "demo",
    detail: "Approved locally. Set RESEND_API_KEY or GMAIL_ACCESS_TOKEN on the server to dispatch real emails.",
  };
}
