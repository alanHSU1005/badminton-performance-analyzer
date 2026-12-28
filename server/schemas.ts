/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { z } from "zod";
import { SKILL_CATEGORIES } from "../src/data/static.js";
import { MAX_FREE_TEXT, MAX_SHORT_TEXT } from "../src/limits.js";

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
export const qnaSchema = body({
  category: z.enum(
    SKILL_CATEGORIES.map((category) => category.name),
    { error: "請選擇有效的技術類別。" }
  ),
  struggleDescription: freeText("碰到的困難"),
});
