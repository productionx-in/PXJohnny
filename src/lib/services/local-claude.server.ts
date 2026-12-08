import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { BrainScope } from "@/lib/domain/types";

const execFileAsync = promisify(execFile);

export interface LocalContextSummary {
  skillsDir: string;
  skills: string[];
  brainDir: string;
  brainFiles: string[];
  personalBrainDir: string;
  personalBrainFiles: string[];
}

function listFiles(dir: string, pattern: RegExp): string[] {
  try {
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isFile() && pattern.test(d.name))
      .map((d) => d.name);
  } catch {
    return [];
  }
}

export function discoverLocalContext(): LocalContextSummary {
  const skillsDir = path.join(os.homedir(), ".claude", "skills");
  const brainDir = path.join(process.cwd(), "company-brain");
  const personalBrainDir = path.join(process.cwd(), "personal-brain");
  let skills: string[] = [];

  try {
    if (fs.existsSync(skillsDir)) {
      skills = fs
        .readdirSync(skillsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() || d.name.endsWith(".md"))
        .map((d) => d.name);
    }
  } catch {
    skills = [];
  }

  return {
    skillsDir,
    skills,
    brainDir,
    brainFiles: listFiles(brainDir, /\.(md|txt|json)$/i),
    personalBrainDir,
    personalBrainFiles: listFiles(personalBrainDir, /\.(md|txt|json)$/i),
  };
}

/** Enforces strict brain isolation: company agents never read personal-brain/, and personal agents only read personal-brain/. */
export function loadBrainSnippets(scope: BrainScope = "company", limit = 6): string {
  const ctx = discoverLocalContext();
  const dir = scope === "personal" ? ctx.personalBrainDir : ctx.brainDir;
  const files = scope === "personal" ? ctx.personalBrainFiles : ctx.brainFiles;
  if (files.length === 0) return "";
  const chunks: string[] = [];
  for (const file of files.slice(0, limit)) {
    try {
      const content = fs.readFileSync(path.join(dir, file), "utf8").slice(0, 2000);
      chunks.push(`### ${file}\n${content}`);
    } catch {
      // skip unreadable
    }
  }
  return chunks.join("\n\n");
}

export async function isClaudeCliAvailable(): Promise<boolean> {
  try {
    await execFileAsync("claude", ["--version"], { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

export async function runLocalClaudeCli(opts: {
  prompt: string;
  systemPrompt?: string | undefined;
  brainScope?: BrainScope | undefined;
  mcpConfigPath?: string | undefined;
  cwd?: string | undefined;
  timeoutMs?: number | undefined;
}): Promise<{ content: string; skillsCount: number; brainFilesCount: number }> {
  const ctx = discoverLocalContext();
  const scope = opts.brainScope ?? "company";
  const brainContext = loadBrainSnippets(scope);
  const brainLabel = scope === "personal" ? "./personal-brain/" : "./company-brain/";
  const fullPrompt = [
    opts.systemPrompt ? `System instructions:\n${opts.systemPrompt}` : "",
    ctx.skills.length > 0 ? `Available local skills in ${ctx.skillsDir}: ${ctx.skills.join(", ")}` : "",
    brainContext ? `Local ${scope === "personal" ? "Personal" : "Company"} Brain (${brainLabel}):\n${brainContext}` : "",
    `Task / Request:\n${opts.prompt}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const args = ["-p", fullPrompt, "--output-format", "text"];
  if (opts.mcpConfigPath && fs.existsSync(opts.mcpConfigPath)) {
    args.push("--mcp-config", opts.mcpConfigPath);
  }

  const { stdout } = await execFileAsync("claude", args, {
    cwd: opts.cwd ?? process.cwd(),
    timeout: opts.timeoutMs ?? 120_000,
    maxBuffer: 4 * 1024 * 1024,
  });

  const content = stdout.trim();
  if (!content) throw new Error("Local claude CLI returned empty output.");
  return {
    content,
    skillsCount: ctx.skills.length,
    brainFilesCount: scope === "personal" ? ctx.personalBrainFiles.length : ctx.brainFiles.length,
  };
}
