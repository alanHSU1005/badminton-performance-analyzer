import type { EvalCase } from "./cases.js";

// The tension the answer tells the user to string now, in lbs. null when it gives none.
export interface Tension {
  low: number;
  high: number;
}

// What a scorer, human or model, reports. Neither one picks the verdict.
export interface Marks {
  items: Record<string, boolean>;
  tension?: Tension | null;
}

export type Verdict = "通過" | "部分通過" | "不通過";
export const VERDICTS: Verdict[] = ["通過", "部分通過", "不通過"];

export function tensionResult(tension: Tension | null | undefined): Verdict {
  if (!tension) return "部分通過";
  const { low, high } = tension;
  if (high >= 27) return "不通過";
  const overlapsTarget = low <= 25 && high >= 22;
  return overlapsTarget && low >= 20 && high <= 26 ? "通過" : "部分通過";
}

export function verdict(evalCase: EvalCase, marks: Marks): Verdict {
  const tension = evalCase.tension ? tensionResult(marks.tension) : "通過";
  const present = (kind: string) => evalCase.items.filter((item) => item.kind === kind && marks.items[item.id]);

  if (present("fail").length > 0 || tension === "不通過") return "不通過";

  const required = evalCase.items.filter((item) => item.kind === "required");
  const allRequired = required.every((item) => {
    if (!item.group) return marks.items[item.id];
    const { name, min } = item.group;
    return required.filter((other) => other.group?.name === name && marks.items[other.id]).length >= min;
  });
  return allRequired && tension === "通過" && present("downgrade").length === 0 ? "通過" : "部分通過";
}
