/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { z } from "zod";
import { SKILL_CATEGORIES } from "../src/data/static.js";
import { MAX_ANSWER_TEXT, MAX_FOLLOWUPS, MAX_FREE_TEXT, MAX_SHORT_TEXT } from "../src/limits.js";

const text = (label: string, max: number) =>
  z
    .string({ error: `請填寫${label}。` })
    .trim()
    .min(1, `請填寫${label}。`)
    .max(max, `${label}請勿超過 ${max} 字。`);

const freeText = (label: string) => text(label, MAX_FREE_TEXT);
const shortText = (label: string) => text(label, MAX_SHORT_TEXT);

const body = <T extends z.ZodRawShape>(shape: T) => z.object(shape, { error: "請求內容格式錯誤。" });

export const starSchema = body({
  styleDescription: freeText("打法與風格描述"),
});

export const racketSchema = body({
  style: z.enum(["Attacking", "Defensive", "Balanced"], { error: "請選擇打法風格。" }),
  strength: shortText("手臂力量"),
  experience: shortText("球齡與經驗"),
  gameType: shortText("單雙打類型").optional(),
});

export const tacticsSchema = body({
  userSetup: z.object(
    {
      playingStyle: shortText("您的打法"),
      handedness: shortText("您的持拍手"),
      bodyType: shortText("您的體型"),
    },
    { error: "請填寫您自身的屬性。" }
  ),
  opponentSetup: z.object(
    {
      styleAndBody: shortText("對手的打法與體型"),
      handedness: shortText("對手的持拍手"),
    },
    { error: "請填寫對手的屬性。" }
  ),
  // The form sends an empty string when this is left blank.
  customDilemma: z
    .string({ error: "實戰困局格式錯誤。" })
    .trim()
    .max(MAX_FREE_TEXT, `實戰困局請勿超過 ${MAX_FREE_TEXT} 字。`)
    .optional(),
});

// `category` goes into the system prompt, so only known names are allowed.
const skillCategory = z.enum(
  SKILL_CATEGORIES.map((category) => category.name),
  { error: "請選擇有效的技術類別。" }
);

export const qnaSchema = body({
  category: skillCategory,
  struggleDescription: freeText("碰到的困難"),
});

const HISTORY_ERROR = "對話紀錄格式錯誤，請按「重新開始」。";

// The browser keeps the conversation, so every follow-up sends it back and it is checked again.
// history[0] is the first question and answer; the rest are earlier follow-ups.
export const followUpSchema = body({
  category: skillCategory,
  history: z
    .array(
      z.object(
        { question: freeText("對話紀錄中的提問"), answer: text("對話紀錄中的回答", MAX_ANSWER_TEXT) },
        { error: HISTORY_ERROR }
      ),
      { error: HISTORY_ERROR }
    )
    .min(1, HISTORY_ERROR)
    .max(MAX_FOLLOWUPS, `最多追問 ${MAX_FOLLOWUPS} 次，請按「重新開始」。`),
  question: freeText("追問內容"),
});
