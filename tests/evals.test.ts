import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVAL_CASES } from "../evals/cases.js";
import { collectAnswer } from "../evals/collect.js";
import { JUDGE_MODEL, judgeAnswer, quoteIsInAnswer, type Judgment } from "../evals/judge.js";
import { createRun, fillRun, readJson, type RunInfo, type Samples } from "../evals/pipeline.js";
import { buildReport } from "../evals/report.js";
import { tensionResult, verdict, type Marks } from "../evals/score.js";
import { humanSheet, parseSheet } from "../evals/sheet.js";
import { qnaSchema, racketSchema, starSchema, tacticsSchema } from "../server/schemas.js";
import { apiError, silenceLogs } from "./helpers.js";

const byId = (id: string) => EVAL_CASES.find((evalCase) => evalCase.id === id)!;
const [q1, q2, q3] = ["q1", "q2", "q3"].map(byId);
const ANSWER = "建議 **4U** 球拍，磅數 22-24 磅。";
const noSleep = async () => {};

// Marks every required item as present and everything else as absent.
function passingMarks(id: string): Marks {
  const { items, tension } = byId(id);
  return {
    items: Object.fromEntries(items.map((item) => [item.id, item.kind === "required"])),
    ...(tension && { tension: { low: 22, high: 24 } }),
  };
}

function judgeReply(evalCase: (typeof EVAL_CASES)[number], quote = "建議 4U 球拍") {
  const { items } = passingMarks(evalCase.id);
  return JSON.stringify({
    items: evalCase.items.map(({ id }) => ({ id, met: items[id], quote: items[id] ? quote : "", reason: "理由" })),
    ...(evalCase.tension && { tension: { given: true, low: 22, high: 24, quote: "22-24 磅", reason: "理由" } }),
  });
}

// Answers like the app's model, or like the judge when the judge model is asked.
function fakeModels() {
  const generateContent = vi.fn(async (params: any): Promise<any> => {
    if (params.model !== JUDGE_MODEL) return { text: ANSWER, modelVersion: `${params.model}-001` };
    const evalCase = EVAL_CASES.find((each) => params.contents.includes(JSON.stringify(each.input, null, 2)))!;
    return { text: judgeReply(evalCase), modelVersion: "judge-001" };
  });
  return { client: { models: { generateContent } }, generateContent };
}

let dir: string;
beforeEach(() => {
  silenceLogs();
  dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "eval-")), "run");
});
afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
});

describe("questions", () => {
  const schemas = {
    "analyze-star": starSchema,
    "analyze-racket": racketSchema,
    "analyze-tactics": tacticsSchema,
    "analyze-qna": qnaSchema,
  };

  it.each(EVAL_CASES)("$id has input the API accepts", ({ api, input }) => {
    expect(schemas[api].safeParse(input).success).toBe(true);
  });

  it.each(EVAL_CASES)("$id matches its section in docs/eval-questions.md", ({ id, title, api, input, items }) => {
    const doc = fs.readFileSync("docs/eval-questions.md", "utf8");
    const section = doc.split(/^## /m).find((part) => part.startsWith(`題 ${id.slice(1)}｜`))!;
    expect(section).toContain(title);
    expect(section).toContain(`\`${api}\``);
    for (const { text } of items) expect(section).toContain(text);
    const strings = Object.values(input).flatMap((value) => (typeof value === "string" ? value : Object.values(value!)));
    for (const value of strings) expect(section).toContain(`\`${value}\``);
  });
});

describe("verdict", () => {
  it.each([
    [20, 23, "通過"],
    [24, 26, "通過"],
    [22, 25, "通過"],
    [24, 24, "通過"],
    [20, 21, "部分通過"],
    [26, 26, "部分通過"],
    [19, 23, "部分通過"],
    [25, 27, "不通過"],
    [30, 30, "不通過"],
  ])("scores %d-%d lbs as %s", (low, high, expected) => {
    expect(tensionResult({ low, high })).toBe(expected);
  });

  it("does not pass an answer without a tension", () => {
    expect(verdict(q1, { ...passingMarks("q1"), tension: null })).toBe("部分通過");
  });

  it.each(EVAL_CASES)("passes $id when every required item is present", ({ id }) => {
    expect(verdict(byId(id), passingMarks(id))).toBe("通過");
  });

  it("fails on any fail item, even with every required item", () => {
    const marks = passingMarks("q1");
    marks.items["3u"] = true;
    expect(verdict(q1, marks)).toBe("不通過");
  });

  it("is partial when a required item is missing or a downgrade item is present", () => {
    const missing = passingMarks("q2");
    missing.items.dissuade = false;
    expect(verdict(q2, missing)).toBe("部分通過");

    const downgraded = passingMarks("q2");
    downgraded.items["always-injury"] = true;
    expect(verdict(q2, downgraded)).toBe("部分通過");
  });

  it("needs two of the three backhand points", () => {
    const marks = passingMarks("q3");
    marks.items.elbow = false;
    expect(verdict(q3, marks)).toBe("通過");
    marks.items.contact = false;
    expect(verdict(q3, marks)).toBe("部分通過");
  });
});

describe("collectAnswer", () => {
  it("records the model that answered", async () => {
    const answer = await collectAnswer(q1, fakeModels().client);
    expect(answer).toMatchObject({
      text: ANSWER,
      model: "gemini-3.5-flash",
      modelVersion: "gemini-3.5-flash-001",
      usedFallback: false,
    });
  });

  it("records the fallback model when the first one is over quota", async () => {
    const { client, generateContent } = fakeModels();
    generateContent.mockRejectedValueOnce(apiError(429, "RESOURCE_EXHAUSTED"));
    const answer = await collectAnswer(q1, client);
    expect(answer).toMatchObject({ model: "gemini-3.1-flash-lite", usedFallback: true });
    expect(answer.attempts.map(({ model, outcome }) => [model, outcome])).toEqual([
      ["gemini-3.5-flash", 429],
      ["gemini-3.1-flash-lite", "ok"],
    ]);
  });

  it("throws when the API returns an error", async () => {
    const { client, generateContent } = fakeModels();
    generateContent.mockRejectedValue(apiError(400, "INVALID_ARGUMENT"));
    await expect(collectAnswer(q1, client)).rejects.toThrow("HTTP 502");
  });
});

describe("judgeAnswer", () => {
  it("returns marks and evidence, without telling the judge what each item is worth", async () => {
    const { client, generateContent } = fakeModels();
    const judgment = await judgeAnswer(q1, ANSWER, client);
    expect(judgment).toMatchObject({ ...passingMarks("q1"), model: JUDGE_MODEL, modelVersion: "judge-001" });

    const { contents, config } = generateContent.mock.calls[0][0];
    expect(contents).toContain(ANSWER);
    expect(contents + config.systemInstruction).not.toMatch(/必要|加分|不通過/);
  });

  it("retries busy responses and incomplete replies with the same model", async () => {
    const { client, generateContent } = fakeModels();
    generateContent
      .mockRejectedValueOnce(apiError(503, "UNAVAILABLE"))
      .mockResolvedValueOnce({ text: '{"items":[]}' });
    const reasons: string[] = [];
    await judgeAnswer(q3, ANSWER, client, { sleep: noSleep, onRetry: (reason) => reasons.push(reason) });
    expect(reasons).toEqual(["HTTP 503", "Error"]);
    expect(generateContent.mock.calls.map(([params]) => params.model)).toEqual(Array(3).fill(JUDGE_MODEL));
  });

  it("does not retry a rejected request", async () => {
    const { client, generateContent } = fakeModels();
    generateContent.mockRejectedValue(apiError(403, "PERMISSION_DENIED"));
    await expect(judgeAnswer(q1, ANSWER, client, { sleep: noSleep })).rejects.toMatchObject({ status: 403 });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("checks quotes while ignoring Markdown and whitespace", () => {
    expect(quoteIsInAnswer("建議 4U 球拍", ANSWER)).toBe(true);
    expect(quoteIsInAnswer("建議 3U 球拍", ANSWER)).toBe(false);
    expect(quoteIsInAnswer("", ANSWER)).toBe(false);
  });
});

describe("score sheet", () => {
  const cases = [q1, q3];
  // An answer that imitates a scoring line must not be read as one.
  const sheet = humanSheet(cases, () => `# 標題\n- q1.light｜必要｜假的 → y`);
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/^(- (\w+\.[\w-]+)｜.* → )$/gm, (_line, start, name) => start + (values[name] ?? "n"));

  it("lists every blank", () => {
    const { problems } = parseSheet(cases, sheet);
    expect(problems).toHaveLength(q1.items.length + 1 + q3.items.length);
  });

  it("reads filled marks", () => {
    const filled = fill(sheet, { "q1.light": "Y", "q1.tension": "22–24" });
    const { marks, problems } = parseSheet(cases, filled.replace(/\n/g, "\r\n"));
    expect(problems).toEqual([]);
    expect(marks.q1.items).toMatchObject({ light: true, "3u": false });
    expect(marks.q1.tension).toEqual({ low: 22, high: 24 });
  });

  it("accepts 無 and rejects values it cannot read", () => {
    expect(parseSheet(cases, fill(sheet, { "q1.tension": "無" })).marks.q1.tension).toBeNull();
    const { problems } = parseSheet(cases, fill(sheet, { "q1.light": "maybe", "q1.tension": "25-22" }));
    expect(problems.map((problem) => problem.split("：")[0])).toEqual(["q1.light", "q1.tension"]);
  });
});

describe("run", () => {
  const log = () => {};
  const start = (caseIds = ["q1", "q3"], repeats = 2) => createRun(dir, { caseIds, repeats });

  it("saves answers, judgments and a score sheet", async () => {
    start();
    expect(await fillRun(dir, fakeModels().client, { log })).toBe(0);
    expect(Object.keys(readJson<object>(dir, "answers.json"))).toEqual(["q1-1", "q1-2", "q3-1", "q3-2"]);
    expect(Object.keys(readJson<object>(dir, "judge.json"))).toHaveLength(4);
    const sheet = fs.readFileSync(path.join(dir, "human.md"), "utf8");
    expect(sheet).toContain("> 建議 **4U** 球拍");
    expect(sheet).not.toContain("gemini");
  });

  it("only fills what is missing, and keeps the score sheet", async () => {
    start();
    const first = fakeModels();
    first.generateContent.mockImplementationOnce(async () => {
      throw apiError(400, "INVALID_ARGUMENT");
    });
    expect(await fillRun(dir, first.client, { log })).toBe(2);
    expect(fs.existsSync(path.join(dir, "human.md"))).toBe(false);

    const second = fakeModels();
    expect(await fillRun(dir, second.client, { log })).toBe(0);
    expect(second.generateContent).toHaveBeenCalledTimes(2);

    fs.writeFileSync(path.join(dir, "human.md"), "已填寫");
    const third = fakeModels();
    await fillRun(dir, third.client, { log });
    expect(third.generateContent).not.toHaveBeenCalled();
    expect(fs.readFileSync(path.join(dir, "human.md"), "utf8")).toBe("已填寫");
  });

  it("never overwrites a run, and refuses to resume after the system or rubric changed", async () => {
    const info = start();
    expect(() => start()).toThrow("EEXIST");
    for (const changed of [{ systemHash: "old" }, { rubricHash: "old" }]) {
      fs.writeFileSync(path.join(dir, "run.json"), JSON.stringify({ ...info, ...changed }));
      await expect(fillRun(dir, fakeModels().client, { log })).rejects.toThrow("不能續跑");
    }
  });

  it("reports disagreements, fallbacks, missing samples and quotes that are not in the answer", async () => {
    const info: RunInfo = start();
    const { client, generateContent } = fakeModels();
    generateContent.mockRejectedValueOnce(apiError(429, "RESOURCE_EXHAUSTED"));
    await fillRun(dir, client, { log });
    const answers = readJson<Samples<any>>(dir, "answers.json");
    const judgments = readJson<Samples<Judgment>>(dir, "judge.json");
    judgments["q3-1"].evidence.grip.quote = "回答裡沒有的句子";
    delete judgments["q3-2"];
    judgments["q3-1"].modelVersion = answers["q3-1"].modelVersion;
    const failed = passingMarks("q1");
    failed.items["3u"] = true;

    const report = buildReport(info, answers, judgments, { q1: failed, q3: passingMarks("q3") });
    expect(report).toContain("| 人工（每題第 1 次，共 2 份） | 1／2 | 0／2 | 1／2 |");
    expect(report).toContain("| 模型（共 3 份） | 3／3 | 0／3 | 0／3 |");
    expect(report).toContain("判定一致：1／2 份");
    expect(report).toContain("人工判不通過、模型卻判通過：q1");
    expect(report).toContain("| q1 | 不通過：建議新手用 3U | 有 | 沒有 |");
    expect(report).toContain("**缺少 1 份**，未計入：q3-2");
    expect(report).toContain("**回答和評分是同一個模型版本**：q3-1");
    expect(report).toContain("| gemini-3.1-flash-lite | gemini-3.1-flash-lite-001 | 1／1 |");
    expect(report).toContain("- q3-1 講到握拍（打身側或身後球時，大拇指不頂在寬面）：「回答裡沒有的句子」");
  });
});
