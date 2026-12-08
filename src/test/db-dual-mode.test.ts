import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  detectDbDriver,
  ensureDbInitialized,
  insertHeartbeatDb,
  insertUsageLogDb,
  listQueuedLocalWorkerTasks,
  loadWorkspaceSnapshot,
  resetDbCacheForTests,
  upsertTaskDb,
} from "@/lib/db/client.server";

describe("dual SQLite & Postgres database layer", () => {
  const savedDbUrl = process.env["DATABASE_URL"];

  beforeEach(() => {
    resetDbCacheForTests();
    process.env["DATABASE_URL"] = "file::memory:";
  });

  afterEach(() => {
    resetDbCacheForTests();
    if (savedDbUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = savedDbUrl;
  });

  it("detects sqlite and postgres drivers from DATABASE_URL", () => {
    expect(detectDbDriver("file:./local.db")).toBe("sqlite");
    expect(detectDbDriver("postgres://user:pass@host:5432/db")).toBe("postgres");
    expect(detectDbDriver("postgresql://user:pass@host:5432/db")).toBe("postgres");
  });

  it("initializes Paperclip tables, seeds workspace, and queues local worker tasks", async () => {
    const driver = await ensureDbInitialized();
    expect(driver).toBe("sqlite");

    const snap = await loadWorkspaceSnapshot("co_px");
    expect(snap.agents.length).toBeGreaterThan(0);
    expect(snap.departments.length).toBeGreaterThan(0);
    expect(snap.knowledge.length).toBeGreaterThan(0);

    await upsertTaskDb({
      id: "tk_worker_1",
      companyId: "co_px",
      origin: "cloud",
      title: "Render HyperFrames reel",
      projectId: "pr_1",
      assignee: "Creative Director",
      status: "queued_for_local_worker",
      priority: "high",
      dueDate: "2026-12-15",
      executionTarget: "local_worker",
      prompt: "Render 1080x1920 reel via FFmpeg",
    });

    const queued = await listQueuedLocalWorkerTasks("co_px");
    const added = queued.find((t) => t.id === "tk_worker_1");
    expect(added).toBeDefined();
    expect(added?.executionTarget).toBe("local_worker");

    await insertHeartbeatDb({
      id: "hb_test_1",
      companyId: "co_px",
      agentId: "ag_orch",
      trigger: "local_worker:tk_worker_1",
      status: "succeeded",
      summary: "Rendered reel",
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
    });
    await insertUsageLogDb({
      id: "us_test_1",
      companyId: "co_px",
      agentId: "ag_orch",
      provider: "claude-cli",
      model: "local-claude",
      tokens: 1500,
      costEur: 0.0045,
      createdAt: new Date().toISOString(),
    });

    const updatedSnap = await loadWorkspaceSnapshot("co_px");
    expect(updatedSnap.heartbeats.some((h) => h.id === "hb_test_1")).toBe(true);
    expect(updatedSnap.usageLogs.some((u) => u.id === "us_test_1")).toBe(true);
  });
});
