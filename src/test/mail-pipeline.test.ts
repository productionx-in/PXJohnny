import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { actions, resetDemoData } from "@/lib/store/store";
import { sendApprovedEmail, syncInboxMessages, triageLeadEmail } from "@/lib/services/mail.server";

describe("mail sync and lead-to-approval pipeline", () => {
  const savedGmail = process.env["GMAIL_ACCESS_TOKEN"];
  const savedResend = process.env["RESEND_API_KEY"];
  const savedOpenAi = process.env["OPENAI_API_KEY"];

  beforeEach(() => {
    resetDemoData();
    delete process.env["GMAIL_ACCESS_TOKEN"];
    delete process.env["RESEND_API_KEY"];
    delete process.env["OPENAI_API_KEY"];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetDemoData();
    if (savedGmail === undefined) delete process.env["GMAIL_ACCESS_TOKEN"];
    else process.env["GMAIL_ACCESS_TOKEN"] = savedGmail;
    if (savedResend === undefined) delete process.env["RESEND_API_KEY"];
    else process.env["RESEND_API_KEY"] = savedResend;
    if (savedOpenAi === undefined) delete process.env["OPENAI_API_KEY"];
    else process.env["OPENAI_API_KEY"] = savedOpenAi;
  });

  it("returns sample lead email in demo mode when GMAIL_ACCESS_TOKEN is unset", async () => {
    const res = await syncInboxMessages(5);
    expect(res.mode).toBe("demo");
    expect(res.messages.length).toBeGreaterThan(0);
    expect(res.messages[0]?.fromEmail).toContain("@");
  });

  it("triages an inbound email and creates client, project, tasks, and approval", async () => {
    const ingested = actions.ingestMails([
      {
        origin: "demo",
        externalId: "ext_test_1",
        fromName: "Jordan Lee",
        fromEmail: "jordan@novastudio.example",
        subject: "Q2 Brand Campaign",
        body: "Looking for a Q2 campaign with budget EUR 30,000.",
        receivedAt: new Date().toISOString(),
      },
    ]);
    expect(ingested).toHaveLength(1);
    const mail = ingested[0]!;

    const triage = await triageLeadEmail({
      companyId: "co_px",
      provider: "openai",
      model: "gpt-5",
      mail: {
        fromName: mail.fromName,
        fromEmail: mail.fromEmail,
        subject: mail.subject,
        body: mail.body,
      },
    });

    const created = actions.recordMailTriage({
      mailId: mail.id,
      agentId: "ag_sales",
      agentName: "Sales Agent",
      origin: triage.mode,
      clientName: triage.clientName,
      industry: triage.industry,
      projectName: triage.projectName,
      budgetEur: triage.budgetEur,
      summary: triage.summary,
      tasks: triage.tasks,
      draftReply: triage.draftReply,
    });

    expect(created).not.toBeNull();
    expect(created!.project.name).toBe("Q2 Brand Campaign");
    expect(created!.tasks.length).toBeGreaterThan(0);
    expect(created!.approval.metadata?.kind).toBe("mail_reply");
    expect(created!.approval.metadata?.toEmail).toBe("jordan@novastudio.example");

    actions.decide(created!.approval.id, "approved");
  });

  it("dispatches approved email via Resend when RESEND_API_KEY is configured", async () => {
    process.env["RESEND_API_KEY"] = "re_test_123";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "email_123" }), { status: 200 }),
    );

    const res = await sendApprovedEmail({
      toEmail: "client@example.com",
      toName: "Client",
      subject: "Re: Proposal",
      body: "Here is your proposal.",
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({ method: "POST" }),
    );
    expect(res.sent).toBe(true);
    expect(res.provider).toBe("resend");
  });
});
