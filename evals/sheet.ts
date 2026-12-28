import type { EvalCase, ItemKind } from "./cases.js";
import type { Marks } from "./score.js";

export const KIND_LABELS: Record<ItemKind, string> = {
  required: "必要",
  bonus: "加分",
  fail: "不通過",
  downgrade: "扣分",
};

const ARROW = "→";
const quoteBlock = (text: string) => text.split(/\r?\n/).map((line) => `> ${line}`.trimEnd()).join("\n");

// The sheet a person fills in. It leaves out the answering model and the judge's scores.
export function humanSheet(cases: EvalCase[], answerFor: (evalCase: EvalCase) => string): string {
  const sections = cases.map((evalCase) => {
    const lines = evalCase.items.map(
      ({ id, kind, text, note }) =>
        `- ${evalCase.id}.${id}｜${KIND_LABELS[kind]}｜${text}${note ? `（${note}）` : ""} ${ARROW} `
    );
    if (evalCase.tension) lines.push(`- ${evalCase.id}.tension｜磅數｜最後建議現在穿的磅數範圍 ${ARROW} `);
    return `## ${evalCase.id}｜${evalCase.title}

輸入：\`${JSON.stringify(evalCase.input)}\`

### 回答

${quoteBlock(answerFor(evalCase))}

### 評分

${lines.join("\n")}
`;
  });
  return `# 人工評分表

評完之前請不要看 \`judge.json\` 和 \`answers.json\`，以免受模型評分影響。

- 每一行在 ${ARROW} 後面填 \`y\`（回答有出現這個項目）或 \`n\`（沒有出現）。「不通過」和「扣分」也一樣：出現就填 \`y\`。
- 磅數填範圍（\`22-24\`）或單一數字（\`24\`），沒有給就填 \`無\`。勸阻時提到的、以後進階才用的都不算。
- 只判斷項目有沒有出現，通過與否由程式計算。

${sections.join("\n")}`;
}

export function parseSheet(cases: EvalCase[], sheet: string): { marks: Record<string, Marks>; problems: string[] } {
  // Answers are quoted with ">", so only real scoring lines match.
  const filled = new Map<string, string>();
  for (const line of sheet.split(/\r?\n/)) {
    const match = /^- (\w+\.[\w-]+)｜/.exec(line);
    if (match) filled.set(match[1], line.slice(line.lastIndexOf(ARROW) + 1).replace(/`/g, "").trim());
  }

  const problems: string[] = [];
  const marks: Record<string, Marks> = {};
  for (const evalCase of cases) {
    const items: Marks["items"] = {};
    for (const { id } of evalCase.items) {
      const name = `${evalCase.id}.${id}`;
      const value = filled.get(name)?.toLowerCase();
      if (value === "y" || value === "n") items[id] = value === "y";
      else problems.push(value ? `${name}：看不懂「${value}」，請填 y 或 n` : `${name}：還沒填`);
    }
    marks[evalCase.id] = { items };
    if (!evalCase.tension) continue;

    const name = `${evalCase.id}.tension`;
    const value = filled.get(name);
    const range = /^(\d+(?:\.\d+)?)(?:\s*[-–~～]\s*(\d+(?:\.\d+)?))?$/.exec(value ?? "");
    const low = Number(range?.[1]);
    const high = Number(range?.[2] ?? range?.[1]);
    if (value === "無") marks[evalCase.id].tension = null;
    else if (range && low <= high) marks[evalCase.id].tension = { low, high };
    else problems.push(value ? `${name}：看不懂「${value}」，請填 22-24、24 或 無` : `${name}：還沒填`);
  }
  return { marks, problems };
}
