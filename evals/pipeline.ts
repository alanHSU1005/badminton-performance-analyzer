import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { GeminiClient } from "../server/gemini.js";
import { EVAL_CASES, RUBRIC_VERSION, type EvalCase } from "./cases.js";
import { collectAnswer, type Answer } from "./collect.js";
import { judgeAnswer, JUDGE_MODEL, type Judgment } from "./judge.js";
import { humanSheet } from "./sheet.js";

export const RUNS_DIR = path.join("evals", "runs");
const CONCURRENCY = 3;

export interface RunInfo {
  startedAt: string;
  commit: string;
  uncommittedChanges: boolean;
  rubricVersion: string;
  judgeModel: string;
  caseIds: string[];
  repeats: number;
  // What produced the answers and the scores. A run may only be resumed while both still match.
  systemHash: string;
  rubricHash: string;
}

// Keyed by sampleKey(). A missing key means the call failed and can be filled in by --resume.
export type Samples<T> = Record<string, T>;

export const sampleKey = (caseId: string, repeat: number) => `${caseId}-${repeat}`;

export function runCases(info: RunInfo): EvalCase[] {
  return EVAL_CASES.filter((evalCase) => info.caseIds.includes(evalCase.id));
}

function hashFiles(files: string[]) {
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(file).update(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
  }
  return hash.digest("hex").slice(0, 16);
}

// The prompts live in server/app.ts and the knowledge base in src/data/knowledge.ts.
export const systemHash = () =>
  hashFiles([
    "server/app.ts",
    "server/gemini.ts",
    "server/schemas.ts",
    "src/data/knowledge.ts",
    "src/data/static.ts",
    "src/limits.ts",
  ]);
export const rubricHash = () => hashFiles(["evals/cases.ts", "evals/judge.ts"]);

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();

export function createRun(dir: string, { caseIds, repeats }: Pick<RunInfo, "caseIds" | "repeats">): RunInfo {
  const info: RunInfo = {
    startedAt: new Date().toISOString(),
    commit: git("rev-parse", "HEAD"),
    uncommittedChanges: git("status", "--porcelain") !== "",
    rubricVersion: RUBRIC_VERSION,
    judgeModel: JUDGE_MODEL,
    caseIds,
    repeats,
    systemHash: systemHash(),
    rubricHash: rubricHash(),
  };
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  fs.mkdirSync(dir); // Fails if it exists, so a run is never overwritten.
  writeJson(dir, "run.json", info);
  return info;
}

export function readJson<T>(dir: string, name: string, fallback?: T): T {
  const file = path.join(dir, name);
  if (fallback !== undefined && !fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(dir: string, name: string, value: unknown) {
  fs.writeFileSync(path.join(dir, name), JSON.stringify(value, null, 2) + "\n");
}

export function assertResumable(info: RunInfo) {
  if (info.systemHash !== systemHash()) {
    throw new Error("提示詞、知識庫或 API 程式和這次執行開始時不同，不能續跑。請重新執行 npm run eval。");
  }
  if (info.rubricHash !== rubricHash()) {
    throw new Error("評分標準或評分提示詞和這次執行開始時不同，不能續跑。請重新執行 npm run eval。");
  }
}

// Errors may quote upstream messages, so they go to the console only, never into the run files.
const describe = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 300);

// Fills in every missing answer and judgment, saving after each one. Returns how many are still missing.
export async function fillRun(
  dir: string,
  client: GeminiClient,
  { log = console.log, sleep }: { log?: (line: string) => void; sleep?: (ms: number) => Promise<void> } = {}
): Promise<number> {
  const info = readJson<RunInfo>(dir, "run.json");
  assertResumable(info);
  const cases = runCases(info);
  const answers = readJson<Samples<Answer>>(dir, "answers.json", {});
  const judgments = readJson<Samples<Judgment>>(dir, "judge.json", {});

  // First repeat of every question before the second, so running out of quota costs repeats, not questions.
  const queue: { evalCase: EvalCase; key: string }[] = [];
  for (let repeat = 1; repeat <= info.repeats; repeat++) {
    for (const evalCase of cases) queue.push({ evalCase, key: sampleKey(evalCase.id, repeat) });
  }
  const total = queue.length;

  async function worker() {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { evalCase, key } = next;
      try {
        if (!answers[key]) {
          answers[key] = await collectAnswer(evalCase, client);
          writeJson(dir, "answers.json", sorted(answers));
          const { model, ms, usedFallback } = answers[key];
          log(`${key} 已回答：${model}${usedFallback ? "（備援）" : ""}，${(ms / 1000).toFixed(1)} 秒`);
        }
        if (!judgments[key]) {
          judgments[key] = await judgeAnswer(evalCase, answers[key].text, client, {
            sleep,
            onRetry: (reason) => log(`${key} 評分重試（${reason}）`),
          });
          writeJson(dir, "judge.json", sorted(judgments));
          log(`${key} 模型評分已存檔`);
        }
      } catch (err) {
        log(`${key} ${answers[key] ? "評分" : "回答"}失敗：${describe(err)}`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // The person scores the first repeat of each question. Never overwrite a sheet they may have started.
  const sheet = path.join(dir, "human.md");
  if (!fs.existsSync(sheet) && cases.every((evalCase) => answers[sampleKey(evalCase.id, 1)])) {
    fs.writeFileSync(sheet, humanSheet(cases, (evalCase) => answers[sampleKey(evalCase.id, 1)].text));
  }
  return 2 * total - Object.keys(answers).length - Object.keys(judgments).length;
}

const sorted = <T>(samples: Samples<T>): Samples<T> =>
  Object.fromEntries(Object.entries(samples).sort(([a], [b]) => a.localeCompare(b)));
