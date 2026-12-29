/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import { rateLimit } from "express-rate-limit";
import type { z } from "zod";
import {
  STARS_KNOWLEDGE,
  RACKETS_KNOWLEDGE,
  SKILLS_KNOWLEDGE,
  TACTICS_KNOWLEDGE,
} from "../src/data/knowledge.js";
import { generateText, GeminiError, type GeminiClient, type GeminiFailure } from "./gemini.js";
import { followUpSchema, qnaSchema, racketSchema, starSchema, tacticsSchema } from "./schemas.js";

const GEMINI_FAILURES: Record<GeminiFailure, { status: number; message: string }> = {
  not_configured: { status: 503, message: "分析服務尚未設定完成，請聯絡網站管理者。" },
  quota: { status: 429, message: "目前已達 AI 服務的請求額度上限，請稍候再重新分析。" },
  busy: { status: 503, message: "AI 服務目前需求量較大，請稍候 10～20 秒再重新分析。" },
  timeout: { status: 504, message: "AI 服務回應逾時，請稍後再重新分析。" },
  empty: { status: 502, message: "AI 沒有產生內容，請調整描述後再重新分析。" },
  failed: { status: 502, message: "AI 服務暫時無法完成分析，請稍後再試。" },
};

export const RATE_LIMIT_PER_MINUTE = 10;

class InvalidInputError extends Error {}

function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new InvalidInputError(parsed.error.issues[0].message);
  return parsed.data;
}

// The first Q&A message, also replayed as the opening turn of a follow-up conversation.
const struggleMessage = (struggle: string) => `我碰到的羽球瓶頸為：\n"""\n${struggle}\n"""`;

// Passes rejected promises to the error middleware
const asyncHandler = (fn: Function) => (req: express.Request, res: express.Response, next: express.NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Builds the API without listening on a port, so tests can drive it directly.
export function createApp({ getClient }: { getClient: () => GeminiClient }) {
  const app = express();

  // Counts are kept in memory: they reset on restart and are not shared between instances.
  // Behind a proxy, set Express's "trust proxy" or every visitor shares one IP.
  app.use(
    "/api/gemini",
    rateLimit({
      windowMs: 60_000,
      limit: RATE_LIMIT_PER_MINUTE,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "分析次數過於頻繁，請稍候一分鐘再試。" },
    })
  );

  app.use(express.json());

  // API Endpoints

  // 1. Star PROFILE matching
  app.post(
    "/api/gemini/analyze-star",
    asyncHandler(async (req: express.Request, res: express.Response) => {
      const { styleDescription } = parseBody(starSchema, req.body);

      const ai = getClient();
      const systemInstruction = `你是一位專業的羽球教練兼球星顧問（Badminton Specialist）。你手邊有一份羽球巨星的背景知識庫：
${STARS_KNOWLEDGE}

請根據使用者輸入的「打法風格與描述」，深入分析其球風。
接著在知識庫中，尋找「與其球風最為切合/相似的一到兩位羽球球星」（亦即使用者的羽球雙胞胎 - "Star Twin"），並以下列結構進行詳細回覆：
1. **球星配對結果 (Your Star Twin)**: 清楚指出是哪位球星。
2. **球風相似性深入剖析 (Style Comparison)**: 逐點深入對比使用者的描述與該球星的獨特風格、打法、戰略核心之處。
3. **專屬戰術指導建議 (Custom Coaching Advice)**: 仿效該球星的打法風格，針對使用者提供一套能發揮其優勢的羽球實戰與訓練建議。

回覆要點、規範：
- 必須僅限在知識庫（包含安賽龍、戴資穎、桃田賢斗、李宗偉、林丹、安洗瑩、崑拉武特、駱建佑、諶龍、山口茜、周天成、李洋、王齊麟、鄭思維、黃雅瓊、渡邊勇大、東野有紗）內尋找，不得憑空捏造！
- 語氣必須親切專業、充沛體育熱情、積極正面。
- 必須以繁體中文撰寫，並使用清晰、排版美觀的 Markdown 回應。`;

      const result = await generateText(ai, {
        model: "gemini-3.5-flash",
        contents: `我的羽球打法與特點描述：\n"""\n${styleDescription}\n"""`,
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      res.json({ result });
    })
  );

  // 2. RACKET ADVISOR
  app.post(
    "/api/gemini/analyze-racket",
    asyncHandler(async (req: express.Request, res: express.Response) => {
      const { style, strength, experience, gameType } = parseBody(racketSchema, req.body);

      const ai = getClient();
      const systemInstruction = `你是一位專業的羽球球拍、裝備配置與物理性專家（Badminton Racket Advisor）。你有一份球拍知識與磅數指南：
${RACKETS_KNOWLEDGE}

請根據使用者提供的打法風格、體能與力量狀態、球齡與經驗、以及偏好的單打或雙打模式（若是單打，注重落點精度、大範圍防守與深遠高遠球的支撐；若是雙打，注重疾速平抽擋、前場搶網與短促連續發力），進行全面的物理/人體工學分析。
並給予以下四個極具體專業的裝備建議：
1. **球拍推薦重量分類 (Weight)**: 如 3U, 4U 抑或 5U，並說明針對使用者的受力理由。
2. **平衡點傾向建議 (Balance Point)**: 如頭重 (Head-heavy), 平衡 (Balanced), 頭輕 (Head-light)，說明與其戰術打法的契合性。
3. **中桿硬度推薦 (Shaft Stiffness)**: 如 Stiff, Medium, Flexible，以及對其手臂肌肉的舒緩/發揮作用。
4. **推薦球線磅數範圍 (String Tension)**: 指出具體建議磅數範圍（如 24-26 磅），並從發力、手感傳導、防傷病角度詳細解釋 WHY。

回覆規範：
- 分析必須融入球柄與中桿在擊球時的物理特性與彈性機制，並結合單雙打戰術特性進行分析。
- 語氣專業具備公信力。
- 必須使用繁體中文，格式化成條理分明、層次清晰、排版精緻的 Markdown。`;

      const userPrompt = `使用者羽球屬性：
- 打法風格: ${style} (進攻、防守或均衡拉吊)
- 身體素質/手臂力量描述: ${strength}
- 球戲年資與經驗程度: ${experience}
- 平時常打的單/雙打類型: ${gameType || "未指定"}`;

      const result = await generateText(ai, {
        model: "gemini-3.5-flash",
        contents: userPrompt,
        config: {
          systemInstruction,
          temperature: 0.6,
        },
      });

      res.json({ result });
    })
  );

  // 3. TACTICS ADVISOR (戰術分析)
  app.post(
    "/api/gemini/analyze-tactics",
    asyncHandler(async (req: express.Request, res: express.Response) => {
      const { userSetup, opponentSetup, customDilemma } = parseBody(tacticsSchema, req.body);

      const ai = getClient();
      const systemInstruction = `你是一位專業的羽球場上表現分析與戰術大師（Badminton Performance Analyst）。你手邊的策略邏輯庫：
${TACTICS_KNOWLEDGE}

請對比使用者的屬性描述（左/右手、高矮、打法等）與其要應對的對手屬性。
根據策略邏輯，特別針對對手的特定體型、慣用手與打法，設計一套「克制/應對戰術大藍圖」。
請包含以下板塊：
1. **戰略大核心 (Strategic Core Concept)**: 分析此對戰組合的物理/生理優劣勢對比。
2. **核心進攻與施壓戰術 (Offensive Plan)**: 告訴使用者如何、打到哪裡、用何種球路來撕扯對手的防線（如針對其腋下、特定死角等）。
3. **防守與被動過渡對策 (Defensive Tactics)**: 使用者如何防止自己落入對手的陷阱或擅長球路中。
4. **絕對雷區 / 禁忌球路 (Strict Warnings)**: 警告使用者絕對不要給對方哪種球，避免暴露自身弱點，並詳述後果。

🌟【極重要：最高優先解決方針指引】
若使用者提供了「自訂特定實戰困局/痛點（customDilemma）」，你必須將此困局列為「最高優先級解決方針」。
請在產出的報告中，專門新增一個極度亮眼的板塊——「★ 自訂實戰困局/痛點突破專區 ★」，或者在上述各板塊中將其標記為「★最高優先級★」，提供 2-3 套深入技術動作與多拍球路銜接的克制與急救解決方案！

回覆規範：
- 回覆應像一位總教練在局間休息時，在戰術板上為隊員量身寫下的臨場秘笈。
- 內容要極為具體（例如：提早搶網前高點、放對手正手近網、攻其反手底線等），避免泛泛而談。
- 必須使用繁體中文，透過生動、條理分明的 Markdown 圖表或列表來呈現。`;

      const userPrompt = `對抗戰局設定：
- 使用者自身屬性與球風: 
${JSON.stringify(userSetup, null, 2)}

- 對手屬性與球風描述 (體型、持拍手、打法): 
${JSON.stringify(opponentSetup, null, 2)}

- 使用者遭遇的自訂特定實戰困局/痛點（若有，請以最高優先級解決方針予以破解）:
${customDilemma ? customDilemma : "（使用者未額外填寫自訂困局，請按照雙方基礎特徵推演常規克制戰術）"}`;

      const result = await generateText(ai, {
        model: "gemini-3.5-flash",
        contents: userPrompt,
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      res.json({ result });
    })
  );

  // 4. TECHNICAL Q&A
  app.post(
    "/api/gemini/analyze-qna",
    asyncHandler(async (req: express.Request, res: express.Response) => {
      const { category, struggleDescription } = parseBody(qnaSchema, req.body);

      const ai = getClient();
      const systemInstruction = `你是一位專業的羽球國家隊技術矯正教練（Badminton Technical Coach）。你專長針對球友細節動作進行物理和力學分析。你手邊的技術糾錯秘笈：
${SKILLS_KNOWLEDGE}

請針對使用者在「${category}」板塊中，所遇到的具體瓶頸（由使用者訊息提供）。
給予最權威、最具體及最溫暖的技術門診：
1. **動作漏洞病灶診斷 (Flaw Diagnosis)**: 從解剖學、力學（如鞭打不順、重心反向、手感不對等）精準點出可能導致其瓶頸的 2-3 個隱密錯誤。
2. **黃金矯正三步驟 (Correction Formula)**: 提出三個「可隨時實踐」的物理步驟或揮拍技巧，教導使用者如何找回正確的手感與姿勢。
3. **場外輔助自主練習 (Self-Drill Suggestion)**: 提供 1 個在家或在場邊即可進行的簡易核心練習動作（或無球揮拍練習）。
4. **常見盲區提醒 (Common Pitfalls)**: 列舉這項技術最容易犯的低級錯誤，叮囑切勿重蹈覆轍。

回覆規範：
- 必須極富技術含金量，文字帶有具體的立體感（如：肘關節帶動、大拇指按壓角度、擊球甜區等）。
- 語氣熱烈、專業、鼓舞人心。
- 必須使用繁體中文與流暢的 Markdown 排版展現。
- 使用者提到關節疼痛時，回答開頭先建議停止該動作並看醫生，再開始分析。
- 回答中不要顯示 TECH 開頭的內部代號。`;

      const result = await generateText(ai, {
        model: "gemini-3.5-flash",
        contents: struggleMessage(struggleDescription),
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      res.json({ result });
    })
  );

  // 5. TECHNICAL Q&A FOLLOW-UP
  app.post(
    "/api/gemini/followup-qna",
    asyncHandler(async (req: express.Request, res: express.Response) => {
      const { category, history, question } = parseBody(followUpSchema, req.body);

      const ai = getClient();
      const systemInstruction = `你是一位專業的羽球國家隊技術矯正教練（Badminton Technical Coach）。使用者已經在「${category}」板塊做過一次技術門診，現在針對同一個問題追問。你手邊的技術糾錯秘笈：
${SKILLS_KNOWLEDGE}

回覆規範：
- 直接回答這次的追問，簡短扼要，以 200 字以內為原則。
- 不要重複先前的四段格式（病灶診斷、矯正步驟、自主練習、常見盲區），也不要重述已經講過的內容。需要時用幾點條列即可，不加大標題。
- 資訊不足以判斷時，先反問一個最關鍵的問題。
- 追問和羽球無關時，簡短說明只能回答羽球動作問題。
- 必須使用繁體中文。
- 使用者提到關節疼痛時，回答開頭先建議停止該動作並看醫生，再回答。
- 回答中不要顯示 TECH 開頭的內部代號。`;

      // The history comes from the browser. It only ever fills user and model turns, never the system prompt.
      const contents = history.flatMap((turn, i) => [
        { role: "user", parts: [{ text: i === 0 ? struggleMessage(turn.question) : turn.question }] },
        { role: "model", parts: [{ text: turn.answer }] },
      ]);
      contents.push({ role: "user", parts: [{ text: question }] });

      const result = await generateText(ai, {
        model: "gemini-3.5-flash",
        contents,
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      res.json({ result });
    })
  );

  // Error middleware. Details go to the log; clients only get a safe message.
  app.use(
    (
      err: any,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err instanceof InvalidInputError) {
        return res.status(400).json({ error: err.message });
      }
      if (err instanceof GeminiError) {
        console.error(`[API] ${req.path} 失敗 (${err.kind}): ${err.message}`);
        const { status, message } = GEMINI_FAILURES[err.kind];
        return res.status(status).json({ error: message });
      }
      // express.json() marks bad request bodies with a 4xx status.
      if (err?.status >= 400 && err?.status < 500) {
        return res.status(err.status).json({ error: "請求格式錯誤，請重新整理頁面後再試。" });
      }
      console.error("[API] 未預期的錯誤:", err);
      res.status(500).json({ error: "伺服器處理時發生未知錯誤，請稍後再試。" });
    }
  );

  return app;
}
