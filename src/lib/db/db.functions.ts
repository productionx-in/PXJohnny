import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  Activity,
  Agent,
  Approval,
  Automation,
  ChatMessage,
  Client,
  KnowledgeSource,
  MailItem,
  Project,
  Task,
} from "@/lib/domain/types";

export const loadWorkspaceServerFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ companyId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { loadWorkspaceSnapshot } = await import("./client.server");
    return loadWorkspaceSnapshot(data.companyId);
  });

export const persistMutationServerFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      kind: z.enum([
        "upsert_agent",
        "upsert_client",
        "upsert_project",
        "upsert_task",
        "upsert_approval",
        "upsert_automation",
        "upsert_knowledge",
        "upsert_mail",
        "insert_activity",
        "insert_chat",
        "clear_chat",
        "delete_record",
      ]),
      table: z.enum(["agents", "clients", "projects", "tasks", "automations", "company_brain"]).optional(),
      id: z.string().optional(),
      companyId: z.string().optional(),
      payload: z.unknown().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const db = await import("./client.server");
    await db.ensureDbInitialized();
    switch (data.kind) {
      case "upsert_agent":
        await db.upsertAgentDb(data.payload as Agent);
        break;
      case "upsert_client":
        await db.upsertClientDb(data.payload as Client);
        break;
      case "upsert_project":
        await db.upsertProjectDb(data.payload as Project);
        break;
      case "upsert_task":
        await db.upsertTaskDb(data.payload as Task);
        break;
      case "upsert_approval":
        await db.upsertApprovalDb(data.payload as Approval);
        break;
      case "upsert_automation":
        await db.upsertAutomationDb(data.payload as Automation);
        break;
      case "upsert_knowledge":
        await db.upsertKnowledgeDb(data.payload as KnowledgeSource);
        break;
      case "upsert_mail":
        await db.upsertMailDb(data.payload as MailItem);
        break;
      case "insert_activity":
        await db.insertActivityDb(data.payload as Activity);
        break;
      case "insert_chat":
        await db.insertChatDb(data.payload as ChatMessage);
        break;
      case "clear_chat":
        if (data.companyId) await db.clearChatDb(data.companyId);
        break;
      case "delete_record":
        if (data.table && data.id) await db.deleteRecordDb(data.table, data.id);
        break;
    }
    return { ok: true };
  });
