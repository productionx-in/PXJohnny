/**
 * Production X — Local Worker Daemon (Claude CLI + OmniBridge + FFmpeg)
 *
 * Polls the workspace database (SQLite `file:./local.db` or Cloud Postgres `DATABASE_URL`)
 * for tasks with status `queued_for_local_worker`, emits a `local_bridge` heartbeat so the
 * UI shows `Local Bridge: Online`, checks Blender/Docker for OmniBridge jobs, and runs
 * `claude` CLI with `--mcp-config mcp-registry.json` + `~/.claude/skills/` + `./company-brain/`.
 *
 * Usage:
 *   npm run worker
 *   node --experimental-strip-types scripts/local-worker.ts --once
 */
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import {
  ensureDbInitialized,
  getDatabaseUrl,
  insertActivityDb,
  insertHeartbeatDb,
  insertUsageLogDb,
  listQueuedLocalWorkerTasks,
  upsertTaskDb,
} from "../src/lib/db/client.server.ts";
import { discoverLocalContext, runLocalClaudeCli } from "../src/lib/services/local-claude.server.ts";

const execFileAsync = promisify(execFile);

function loadEnvFile(fileName: string) {
  const full = path.join(process.cwd(), fileName);
  if (!fs.existsSync(full)) return;
  for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(".env");
loadEnvFile(".env.local");

const POLL_MS = Number(process.env["WORKER_POLL_MS"] ?? "5000");
const ONCE = process.argv.includes("--once");
const MCP_CONFIG_PATH = path.join(process.cwd(), "mcp-registry.json");

async function pingLocalBridge() {
  const now = new Date().toISOString();
  await insertHeartbeatDb({
    id: "hb_local_bridge",
    companyId: "co_px",
    agentId: "local_bridge",
    trigger: "local_bridge_ping",
    status: "succeeded",
    summary: "Local Worker + OmniBridge online",
    startedAt: now,
    finishedAt: now,
  });
}

async function checkCommand(cmd: string, args: string[]): Promise<boolean> {
  try {
    await execFileAsync(cmd, args, { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

async function checkOmniBridgeDependencies(taskText: string): Promise<{ ready: boolean; detail: string }> {
  const needsBlender = /blender|3d|render/i.test(taskText);
  const needsDocker = /docker|sandbox|verify|code/i.test(taskText);

  const [blenderOk, dockerOk] = await Promise.all([
    needsBlender ? checkCommand("blender", ["--version"]) : Promise.resolve(true),
    needsDocker ? checkCommand("docker", ["info"]) : Promise.resolve(true),
  ]);

  if (needsBlender && !blenderOk) {
    return { ready: false, detail: "Blender is not running or not in PATH yet. Open Blender locally and re-queue." };
  }
  if (needsDocker && !dockerOk) {
    return { ready: false, detail: "Docker daemon is not running yet. Start Docker Desktop and re-queue." };
  }
  return { ready: true, detail: "OmniBridge local runtime ready" };
}

async function processOnce() {
  await pingLocalBridge();
  const tasks = await listQueuedLocalWorkerTasks();
  if (tasks.length === 0) return 0;

  for (const task of tasks) {
    const startedAt = new Date().toISOString();
    const hbId = `hb_${Math.random().toString(36).slice(2, 9)}`;
    const isOmniBridge =
      task.requiredTools?.includes("omnibridge") ||
      /omnibridge|blender|3d|sandbox|docker/i.test(`${task.title} ${task.prompt ?? ""}`);

    console.log(`[local-worker] Picked up task ${task.id}: ${task.title}${isOmniBridge ? " [OmniBridge]" : ""}`);

    if (isOmniBridge) {
      const check = await checkOmniBridgeDependencies(`${task.title} ${task.prompt ?? ""}`);
      if (!check.ready) {
        console.warn(`[local-worker] Holding ${task.id}: ${check.detail}`);
        await upsertTaskDb({
          ...task,
          status: "blocked",
          workerOutput: check.detail,
        });
        await insertActivityDb({
          id: `ac_${Math.random().toString(36).slice(2, 9)}`,
          companyId: task.companyId,
          origin: "local",
          at: new Date().toISOString(),
          actor: "OmniBridge Worker",
          text: `Paused "${task.title}": ${check.detail}`,
        });
        continue;
      }
    }

    await upsertTaskDb({ ...task, status: "in_progress" });
    await insertHeartbeatDb({
      id: hbId,
      companyId: task.companyId,
      agentId: "ag_orch",
      trigger: `local_worker:${task.id}`,
      status: "running",
      summary: `Running local job: ${task.title}`,
      startedAt,
    });

    try {
      const prompt =
        task.prompt?.trim() ||
        `Execute this agency task locally using available skills and company brain:\nTitle: ${task.title}\nAssignee: ${task.assignee}`;
      const result = await runLocalClaudeCli({
        prompt,
        brainScope: "company",
        mcpConfigPath: isOmniBridge ? MCP_CONFIG_PATH : undefined,
      });
      const finishedAt = new Date().toISOString();

      await upsertTaskDb({
        ...task,
        status: "done",
        workerOutput: result.content,
      });
      await insertHeartbeatDb({
        id: hbId,
        companyId: task.companyId,
        agentId: "ag_orch",
        trigger: `local_worker:${task.id}`,
        status: "succeeded",
        summary: `Completed: ${task.title}`,
        startedAt,
        finishedAt,
      });
      await insertUsageLogDb({
        id: `us_${Math.random().toString(36).slice(2, 9)}`,
        companyId: task.companyId,
        agentId: "ag_orch",
        provider: "claude-cli",
        model: "local-claude",
        tokens: 0,
        costEur: 0,
        createdAt: finishedAt,
      });
      await insertActivityDb({
        id: `ac_${Math.random().toString(36).slice(2, 9)}`,
        companyId: task.companyId,
        origin: "local",
        at: finishedAt,
        actor: isOmniBridge ? "OmniBridge Worker" : "Local Worker",
        text: `Completed queued job "${task.title}"`,
      });
      console.log(`[local-worker] Done: ${task.id}`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const finishedAt = new Date().toISOString();
      console.error(`[local-worker] Failed ${task.id}: ${msg}`);
      await upsertTaskDb({
        ...task,
        status: "blocked",
        workerOutput: `Local worker error: ${msg}`,
      });
      await insertHeartbeatDb({
        id: hbId,
        companyId: task.companyId,
        agentId: "ag_orch",
        trigger: `local_worker:${task.id}`,
        status: "failed",
        summary: msg.slice(0, 140),
        startedAt,
        finishedAt,
      });
    }
  }
  return tasks.length;
}

async function main() {
  const driver = await ensureDbInitialized();
  const ctx = discoverLocalContext();
  console.log(`[local-worker] Connected (${driver}: ${getDatabaseUrl()})`);
  console.log(
    `[local-worker] Skills: ${ctx.skills.length} (${ctx.skillsDir}) | Company Brain: ${ctx.brainFiles.length} | Personal Brain: ${ctx.personalBrainFiles.length}`,
  );
  if (fs.existsSync(MCP_CONFIG_PATH)) {
    console.log(`[local-worker] MCP Config: ${MCP_CONFIG_PATH}`);
  }

  if (ONCE) {
    await processOnce();
    return;
  }

  console.log(`[local-worker] Polling every ${POLL_MS}ms for queued_for_local_worker tasks...`);
  for (;;) {
    try {
      await processOnce();
    } catch (error) {
      console.error("[local-worker] Poll error:", error);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

void main();
