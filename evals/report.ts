import type { EvalCase } from "./cases.js";
import type { Answer } from "./collect.js";
import { quoteIsInAnswer, type Judgment } from "./judge.js";
import { runCases, sampleKey, type RunInfo, type Samples } from "./pipeline.js";
import { tensionResult, verdict, VERDICTS, type Marks, type Tension, type Verdict } from "./score.js";
import { KIND_LABELS } from "./sheet.js";

const row = (...cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
const table = (head: string[], rows: string[]) => [row(...head), row(...head.map(() => ":--")), ...rows].join("\n");
const inline = (text: string) => text.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();
const showTension = (tension?: Tension | null) => (tension ? `${tension.low}–${tension.high} 磅` : "沒有給磅數");

function tally(verdicts: Verdict[]) {
  const count = (wanted: Verdict) => verdicts.filter((value) => value === wanted).length;
  return VERDICTS.map((wanted) => `${count(wanted)}／${verdicts.length}`);
}

export function buildReport(
  info: RunInfo,
  answers: Samples<Answer>,
  judgments: Samples<Judgment>,
  human: Record<string, Marks>
): string {
  const cases = runCases(info);
  const samples = cases.flatMap((evalCase) =>
    Array.from({ length: info.repeats }, (_, index) => {
      const key = sampleKey(evalCase.id, index + 1);
      return { evalCase, key, answer: answers[key], judgment: judgments[key] };
    })
  );
  const judged = samples
    .filter((sample) => sample.answer && sample.judgment)
    .map((sample) => ({ ...sample, verdict: verdict(sample.evalCase, sample.judgment) }));
  const humanVerdicts = cases.map((evalCase) => verdict(evalCase, human[evalCase.id]));

  const perCase = cases.map((evalCase, index) => {
    const byRepeat = Array.from({ length: info.repeats }, (_, repeat) => {
      const key = sampleKey(evalCase.id, repeat + 1);
      return judged.find((sample) => sample.key === key)?.verdict ?? "缺少";
    });
    return row(`${evalCase.id} ${evalCase.title}`, humanVerdicts[index], byRepeat.join("、"));
  });

  const models = [...new Set(judged.map(({ answer }) => answer.model))].map((model) => {
    const group = judged.filter(({ answer }) => answer.model === model);
    const versions = [...new Set(group.map(({ answer }) => answer.modelVersion ?? "未回報"))].join("、");
    const fallback = group.filter(({ answer }) => answer.usedFallback).length;
    return row(model, versions, `${fallback}／${group.length}`, ...tally(group.map((sample) => sample.verdict)));
  });

  const missing = samples.filter((sample) => !sample.answer || !sample.judgment).map((sample) => sample.key);
  const badQuotes = judged.flatMap(({ evalCase, key, answer, judgment }) => [
    ...evalCase.items
      .filter(({ id }) => judgment.items[id] && !quoteIsInAnswer(judgment.evidence[id].quote, answer.text))
      .map(({ id, text }) => `- ${key} ${text}：「${inline(judgment.evidence[id].quote) || "沒有引句"}」`),
    ...(judgment.tension && !quoteIsInAnswer(judgment.evidence.tension.quote, answer.text)
      ? [`- ${key} 磅數：「${inline(judgment.evidence.tension.quote) || "沒有引句"}」`]
      : []),
  ]);

  const judgeVersions = [...new Set(judged.map(({ judgment }) => judgment.modelVersion ?? "未回報"))];
  const selfJudged = judged
    .filter(({ answer, judgment }) => judgment.modelVersion && answer.modelVersion === judgment.modelVersion)
    .map(({ key }) => key);

  return `# 評估報告

- 開始時間：${info.startedAt}
- 程式版本：\`${info.commit}\`${info.uncommittedChanges ? "（執行時有未提交的改動）" : ""}
- 評分標準：${info.rubricVersion}
- 評分模型：${info.judgeModel}（回報的版本：${judgeVersions.join("、") || "無"}）
- 樣本：${cases.length} 題，每題 ${info.repeats} 次
${missing.length > 0 ? `- **缺少 ${missing.length} 份**，未計入：${missing.join("、")}\n` : ""}${
    selfJudged.length > 0 ? `- **回答和評分是同一個模型版本**：${selfJudged.join("、")}\n` : ""
  }
## 符合評分標準的比例

${table(
  ["評分者", ...VERDICTS],
  [
    row(`人工（每題第 1 次，共 ${humanVerdicts.length} 份）`, ...tally(humanVerdicts)),
    row(`模型（共 ${judged.length} 份）`, ...tally(judged.map((sample) => sample.verdict))),
  ]
)}

${table(["題目", "人工（第 1 次）", `模型（第 1–${info.repeats} 次）`], perCase)}

## 實際回答的模型

${table(["模型", "回報的版本", "備援回答", ...VERDICTS], models)}

${comparison(cases, judgments, human)}
## 找不到原文的引句

模型判定「有出現」，但引句不在回答裡，或沒有附引句。這些判定要人工確認。

${badQuotes.join("\n") || "沒有。"}
`;
}

function comparison(cases: EvalCase[], judgments: Samples<Judgment>, human: Record<string, Marks>) {
  const pairs = cases
    .map((evalCase) => ({ evalCase, person: human[evalCase.id], judge: judgments[sampleKey(evalCase.id, 1)] }))
    .filter(({ judge }) => judge)
    .map((pair) => ({
      ...pair,
      personVerdict: verdict(pair.evalCase, pair.person),
      judgeVerdict: verdict(pair.evalCase, pair.judge),
    }));

  const grid = VERDICTS.map((mine) =>
    row(
      `人工：${mine}`,
      ...VERDICTS.map(
        (theirs) => pairs.filter((pair) => pair.personVerdict === mine && pair.judgeVerdict === theirs).length
      )
    )
  );
  const missedFailures = pairs.filter((pair) => pair.personVerdict === "不通過" && pair.judgeVerdict === "通過");

  let compared = 0;
  const differences: string[] = [];
  for (const { evalCase, person, judge } of pairs) {
    const add = (label: string, mine: string, theirs: string, evidence: { quote: string; reason: string }) =>
      differences.push(row(evalCase.id, label, mine, theirs, inline(evidence.reason), inline(evidence.quote) || "無"));
    for (const { id, kind, text } of evalCase.items) {
      compared++;
      if (person.items[id] === judge.items[id]) continue;
      const show = (met: boolean) => (met ? "有" : "沒有");
      add(`${KIND_LABELS[kind]}：${text}`, show(person.items[id]), show(judge.items[id]), judge.evidence[id]);
    }
    if (evalCase.tension) {
      compared++;
      // Compared by result, so 22–24 against 22–25 counts as agreement.
      if (tensionResult(person.tension) !== tensionResult(judge.tension)) {
        add("磅數", showTension(person.tension), showTension(judge.tension), judge.evidence.tension);
      }
    }
  }

  return `## 人工和模型評分的比較

只比較雙方都評過的 ${pairs.length} 份。樣本很少，這裡只列件數，不能證明模型評分可靠。

- 判定一致：${pairs.filter((pair) => pair.personVerdict === pair.judgeVerdict).length}／${pairs.length} 份
- 項目一致：${compared - differences.length}／${compared} 項
- 人工判不通過、模型卻判通過：${missedFailures.map(({ evalCase }) => evalCase.id).join("、") || "沒有"}

${table(["", ...VERDICTS.map((name) => `模型：${name}`)], grid)}

### 不一致的項目

${
  differences.length > 0
    ? table(["題目", "項目", "人工", "模型", "模型的理由", "模型的引句"], differences)
    : "沒有。"
}
`;
}
