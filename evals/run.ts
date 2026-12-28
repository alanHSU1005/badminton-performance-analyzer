import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { getGeminiClient } from "../server/gemini.js";
import { EVAL_CASES } from "./cases.js";
import type { Answer } from "./collect.js";
import type { Judgment } from "./judge.js";
import { createRun, fillRun, readJson, rubricHash, runCases, RUNS_DIR, type RunInfo, type Samples } from "./pipeline.js";
import { buildReport } from "./report.js";
import { parseSheet } from "./sheet.js";

const USAGE = `用法：
  npm run eval                              跑全部題目，每題 3 次
  npm run eval -- --case q1 --repeats 1     只跑一題（可重複 --case）
  npm run eval -- --resume <執行編號>       只補缺少的部分
  npm run eval:report                       用最近一次執行產生報告
  npm run eval:report -- --run <執行編號>   指定執行`;

function runDir(id: string) {
  const dir = path.join(RUNS_DIR, path.basename(id));
  if (!fs.existsSync(path.join(dir, "run.json"))) throw new Error(`找不到執行 ${dir}`);
  return dir;
}

function latestRun() {
  const ids = fs.existsSync(RUNS_DIR) ? fs.readdirSync(RUNS_DIR).sort() : [];
  if (ids.length === 0) throw new Error("還沒有執行過評估，請先執行 npm run eval。");
  return ids[ids.length - 1];
}

async function evaluate(options: { case?: string[]; repeats?: string; resume?: string }) {
  let dir: string;
  if (options.resume) {
    dir = runDir(options.resume);
  } else {
    const caseIds = options.case ?? EVAL_CASES.map((evalCase) => evalCase.id);
    const unknown = caseIds.filter((id) => !EVAL_CASES.some((evalCase) => evalCase.id === id));
    if (unknown.length > 0) throw new Error(`沒有這些題目：${unknown.join("、")}`);
    const repeats = Number(options.repeats ?? 3);
    if (!Number.isInteger(repeats) || repeats < 1) throw new Error("--repeats 要是正整數");
    getGeminiClient(); // Fail on a missing key before creating the folder.

    dir = path.join(RUNS_DIR, new Date().toISOString().slice(0, 19).replace(/:/g, "-"));
    if (createRun(dir, { caseIds, repeats }).uncommittedChanges) {
      console.warn("注意：有未提交的改動，這次結果無法只靠 commit 重現。");
    }
  }

  console.log(`結果存到 ${dir}`);
  const missing = await fillRun(dir, getGeminiClient());
  if (missing > 0) {
    console.log(`\n還缺 ${missing} 項。稍後執行：npm run eval -- --resume ${path.basename(dir)}`);
    process.exitCode = 1;
    return;
  }
  console.log(`\n全部完成，模型評分已存檔。請先填 ${path.join(dir, "human.md")}，再執行 npm run eval:report。`);
}

function report(id: string) {
  const dir = runDir(id);
  const info = readJson<RunInfo>(dir, "run.json");
  if (info.rubricHash !== rubricHash()) throw new Error("評分標準已經改過，和這次執行使用的不同，無法產生報告。");
  const sheet = path.join(dir, "human.md");
  if (!fs.existsSync(sheet)) throw new Error(`沒有評分表，請先執行 npm run eval -- --resume ${path.basename(dir)}`);

  const { marks, problems } = parseSheet(runCases(info), fs.readFileSync(sheet, "utf8"));
  if (problems.length > 0) throw new Error(`${sheet} 還沒填完：\n- ${problems.join("\n- ")}`);

  const answers = readJson<Samples<Answer>>(dir, "answers.json");
  const judgments = readJson<Samples<Judgment>>(dir, "judge.json", {});
  const file = path.join(dir, "report.md");
  fs.writeFileSync(file, buildReport(info, answers, judgments, marks));
  console.log(`報告已存到 ${file}`);
}

try {
  const { values } = parseArgs({
    options: {
      report: { type: "boolean" },
      run: { type: "string" },
      resume: { type: "string" },
      case: { type: "string", multiple: true },
      repeats: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (values.help) console.log(USAGE);
  else if (values.report) report(values.run ?? latestRun());
  else await evaluate(values);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
