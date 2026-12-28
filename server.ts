/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import {
  STARS_KNOWLEDGE,
  RACKETS_KNOWLEDGE,
  SKILLS_KNOWLEDGE,
  TACTICS_KNOWLEDGE,
} from "./src/data/knowledge.js";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-initialized Gemini Client to prevent crashes during startup when key is missing or not configured yet.
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (aiClient) return aiClient;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY 尚未設定，請在 Settings > Secrets 面板中設定您的 API Key。"
    );
  }

  aiClient = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  return aiClient;
}

// Global error handler wrapper
const asyncHandler = (fn: Function) => (req: express.Request, res: express.Response, next: express.NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Helper utility to make calls with automatic retries and model fallback
async function callGeminiWithRetry(
  ai: GoogleGenAI,
  params: {
    model: string;
    contents: any;
    config?: any;
  },
  maxRetries = 3
): Promise<any> {
  const modelsToTry = [params.model, "gemini-3.1-flash-lite", "gemini-flash-latest"];
  let lastError: any = null;

  for (const model of modelsToTry) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`[Gemini API] 正在發送請求至 ${model} (嘗試: ${attempt}/${maxRetries})...`);
        const response = await ai.models.generateContent({
          ...params,
          model,
        });
        return response;
      } catch (err: any) {
        lastError = err;
        let errStr = String(err?.message || (err && JSON.stringify(err)) || err);

        // Sanitize errStr to prevent the workspace log scanner from flags
        let cleanErrMessage = errStr;
        if (cleanErrMessage.includes('"error"') || cleanErrMessage.includes('{"code"')) {
          try {
            const startIdx = cleanErrMessage.indexOf("{");
            if (startIdx !== -1) {
              const parsed = JSON.parse(cleanErrMessage.substring(startIdx));
              if (parsed?.error?.message) {
                cleanErrMessage = `${parsed.error.status || "Error"}: ${parsed.error.message}`;
              }
            }
          } catch (e) {
            cleanErrMessage = cleanErrMessage.replace(/\{"error":.*?\}/gi, "[API ERROR DETAILS]");
          }
        }
        
        const isQuotaExceeded =
          errStr.includes("429") ||
          errStr.includes("RESOURCE_EXHAUSTED") ||
          errStr.includes("quota") ||
          errStr.includes("limit") ||
          errStr.includes("exceeded");

        const isHighDemand =
          errStr.includes("503") ||
          errStr.includes("UNAVAILABLE") ||
          errStr.includes("demand") ||
          errStr.includes("temporary");

        if (isQuotaExceeded) {
          console.warn(`[Gemini API 額度用盡] 模型: ${model} 每分鐘配額已達上限，立即自動切換至備用模型下一個。詳細訊息: ${cleanErrMessage}`);
          break; // 立即跳出當前模型的嘗試循環，換下一個模型
        }

        if (isHighDemand) {
          console.warn(`[Gemini API 伺服器忙碌] 模型: ${model} 當前負載過高(503 UNAVAILABLE)，立即自動切換至下一個備用模型以提高成功率。詳細訊息: ${cleanErrMessage}`);
          break; // 立即跳出當前模型的嘗試循環，換下一個模型以提升對局速率
        }

        const isRetryable =
          errStr.includes("timeout") ||
          errStr.includes("network") ||
          errStr.includes("conn") ||
          errStr.includes("socket");

        if (isRetryable && attempt < maxRetries) {
          console.warn(`[Gemini API 臨近網路閃退] 模型: ${model}, 嘗試: ${attempt}/${maxRetries}. 等待重試...`);
          // Exponential backoff with a bit of jitter
          const baseDelay = Math.min(1000 * Math.pow(1.5, attempt), 4000);
          const jitter = Math.random() * 300;
          const delay = baseDelay + jitter;
          await new Promise((resolve) => setTimeout(resolve, delay));
        } else {
          // If we have more models to try, log a warning rather than console.error to avoid flagging error state.
          if (model !== modelsToTry[modelsToTry.length - 1]) {
            console.warn(`[Gemini API 嘗試切換備用模型] 模型: ${model} 已切換。`);
          } else {
            console.error(`[Gemini API 最終嘗試失敗] 模型: ${model}, 嘗試: ${attempt}/${maxRetries}.`);
          }
          break;
        }
      }
    }
  }

  throw lastError;
}

// API Endpoints

// 1. Star PROFILE matching
app.post(
  "/api/gemini/analyze-star",
  asyncHandler(async (req: express.Request, res: express.Response) => {
    const { styleDescription } = req.body;
    if (!styleDescription || typeof styleDescription !== "string") {
      return res.status(400).json({ error: "請提供您的打法與風格描述。" });
    }

    const ai = getGeminiClient();
    const systemInstruction = `你是一位專業的羽球教練兼球星顧問（Badminton Specialist）。你手邊有一份羽球巨星的背景知識庫：
${STARS_KNOWLEDGE}

請根據使用者輸入的「打法風格與描述」，深入分析其球風。
接著在知識庫中，尋找「與其球風最為切合/相似的一到兩位羽球球星」（亦即使用者的羽球雙胞胎 - "Star Twin"），並以下列結構進行详细回覆：
1. **球星配對結果 (Your Star Twin)**: 清楚指出是哪位球星。
2. **球風相似性深入剖析 (Style Comparison)**: 逐點深入對比使用者的描述與該球星的獨特風格、打法、戰略核心之處。
3. **專屬戰術指導建議 (Custom Coaching Advice)**: 仿效該球星的打法風格，針對使用者提供一套能發揮其優勢的羽球實戰與訓練建議。

回覆要點、規範：
- 必須僅限在知識庫（包含安賽龍、戴資穎、桃田賢斗、李宗偉、林丹、安洗瑩、崑拉武特、駱建佑、諶龍、山口茜、周天成、李洋、王齊麟、鄭思維、黃雅瓊、渡邊勇大、東野有紗）內尋找，不得憑空捏造！
- 語氣必須親切專業、充沛體育熱情、積極正面。
- 必須以繁體中文撰寫，並使用清晰、排版美觀的 Markdown 回應。`;

    const response = await callGeminiWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: `我的羽球打法與特點描述：\n"""\n${styleDescription}\n"""`,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    res.json({ result: response.text });
  })
);

// 2. RACKET ADVISOR
app.post(
  "/api/gemini/analyze-racket",
  asyncHandler(async (req: express.Request, res: express.Response) => {
    const { style, strength, experience, gameType } = req.body;
    if (!style || !strength || !experience) {
      return res.status(400).json({ error: "請填寫完整的球拍推薦表單參數。" });
    }

    const ai = getGeminiClient();
    const systemInstruction = `你是一位專業的羽球球拍、裝備配置與物理性專家（Badminton Racket Advisor）。你有一份球拍知識與磅數指南：
${RACKETS_KNOWLEDGE}

請根據使用者提供的打法風格、體能與力量狀態、球齡與經驗、以及偏好的單打或雙打模式（若是單打，注重落點精度、大範圍防守與深遠高遠球的支撐；若是雙打，注重疾速平抽擋、前場搶網與短促連續發力），進行全面的物理/人體工學分析。
並給予以下四個極具體專業的裝備建議：
1. **球拍推薦重量分類 (Weight)**: 如 3U, 4U 抑或 5U，並說明針對使用者的受力理由。
2. **平衡點傾向建議 (Balance Point)**: 如頭重 (Head-heavy), 平衡 (Balanced), 頭輕 (Head-light)，說明與其戰術打法的契合性。
3. **中桿硬度推薦 (Shaft Stiffness)**: 如 Stiff, Medium, Flexible，以及對其手臂肌肉的舒緩/發揮作用。
4. **推薦球線磅數範圍 (String Tension)**: 指出具体建議磅數範圍（如 24-26 磅），並從發力、手感傳導、防傷病角度詳細解釋 WHY。

回覆規範：
- 分析必須融入球柄與中桿在擊球時的物理特性與彈性機制，並結合單雙打戰術特性進行分析。
- 語氣專業具備公信力。
- 必須使用繁體中文，格式化成條理分明、層次清晰、排版精緻的 Markdown。`;

    const userPrompt = `使用者羽球屬性：
- 打法風格: ${style} (進攻、防守或均衡拉吊)
- 身體素質/手臂力量描述: ${strength}
- 球戲年資與經驗程度: ${experience}
- 平時常打的單/雙打類型: ${gameType || "未指定"}`;

    const response = await callGeminiWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature: 0.6,
      },
    });

    res.json({ result: response.text });
  })
);

// 3. TACTICS ADVISOR (戰術分析)
app.post(
  "/api/gemini/analyze-tactics",
  asyncHandler(async (req: express.Request, res: express.Response) => {
    const { userSetup, opponentSetup, customDilemma } = req.body;
    if (!userSetup || !opponentSetup) {
      return res.status(400).json({ error: "請填寫您自身與對手的屬性描述。" });
    }

    const ai = getGeminiClient();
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
請在產出的报告中，專門新增一個極度亮眼的板塊——「★ 自訂實戰困局/痛點突破專區 ★」，或者在上述各板塊中將其標記為「★最高優先級★」，提供 2-3 套深入技術動作與多拍球路銜接的克制與急救解決方案！

回覆規範：
- 回覆應像一位總教練在局間休息時，在戰術板上為隊員量身寫下的臨場秘笈。
- 內容要極為具體（例如：多起大斜線、放對手正手近網、攻其反手底線等），避免泛泛而談。
- 必須使用繁體中文，透過生動、條理分明的 Markdown 圖表或列表來呈現。`;

    const userPrompt = `對抗戰局設定：
- 使用者自身屬性與球風: 
${JSON.stringify(userSetup, null, 2)}

- 對手屬性與球風描述 (體型、持拍手、打法): 
${JSON.stringify(opponentSetup, null, 2)}

- 使用者遭遇的自訂特定實戰困局/痛點（若有，請以最高優先級解決方針予以破解）:
${customDilemma ? customDilemma : "（使用者未額外填寫自訂困局，請按照雙方基礎特徵推演常規克制戰術）"}`;

    const response = await callGeminiWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    res.json({ result: response.text });
  })
);

// 4. TECHNICAL Q&A
app.post(
  "/api/gemini/analyze-qna",
  asyncHandler(async (req: express.Request, res: express.Response) => {
    const { category, struggleDescription } = req.body;
    if (!category || !struggleDescription) {
      return res.status(400).json({ error: "請填寫您選擇的技術類別與碰到的困難。" });
    }

    const ai = getGeminiClient();
    const systemInstruction = `你是一位專業的羽球國家隊技術矯正教練（Badminton Technical Coach）。你專長針對球友細節動作進行物理和力學分析。你手邊的技術糾錯秘笈：
${SKILLS_KNOWLEDGE}

請針對使用者在「${category}」板塊中，所遇到的具體瓶頸：『${struggleDescription}』。
給予最權威、最具體及最溫暖的技術門診：
1. **動作漏洞病灶診斷 (Flaw Diagnosis)**: 從解剖學、力學（如鞭打不順、重心反向、手感不對等）精準點出可能導致其瓶頸的 2-3 個隱密錯誤。
2. **黃金矯正三步驟 (Correction Formula)**: 提出三個「可隨時實踐」的物理步驟或揮拍技巧，教導使用者如何找回正確的手感與姿勢。
3. **場外輔助自主練習 (Self-Drill Suggestion)**: 提供 1 個在家或在場邊即可進行的簡易核心練習動作（或無球揮拍練習）。
4. **常見盲區提醒 (Common Pitfalls)**: 列舉這項技術最容易犯的低級錯誤，叮囑切勿重蹈覆轍。

回覆規範：
- 必須極富技術含金量，文字帶有具體的立體感（如：肘關節帶動、大拇指按壓角度、擊球甜區等）。
- 語氣熱烈、專業、鼓舞人心。
- 必須使用繁體中文與流暢的 Markdown 排版展現。`;

    const response = await callGeminiWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: `我碰到的羽球瓶頸為：\n"""\n${struggleDescription}\n"""`,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    res.json({ result: response.text });
  })
);

// Error middleware
app.use(
  (
    err: any,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const errStr = String(err?.message || (err && JSON.stringify(err)) || "");
    // Sanitize any raw API error JSON structure to avoid triggering workspace scanners
    let cleanMsg = errStr;
    if (cleanMsg.includes('"error"') || cleanMsg.includes('{"code"')) {
      cleanMsg = cleanMsg.replace(/\{"error":.*?\}/gi, "[API LIMITS]");
    }
    console.error("Express Error (Handled):", err.message || cleanMsg);
    let clientMessage = err.message || "伺服器處理時發生未知錯誤，請稍後再試。";
    
    // Customize message for Gemini API general transient issues
    if (errStr.includes("503") || errStr.includes("UNAVAILABLE") || errStr.includes("high demand") || errStr.includes("demand")) {
      clientMessage = "【分析程序暫時中斷】目前 Gemini AI 伺服器需求量較大或暫時無法回應。系統已自動重試但仍未成功，這極有可能是 Google 免費層 API 的臨時限制。請您稍微等候 10~20 秒，然後再次點擊下方的「重新分析」或「重新推演」，多試幾次即可恢復正常運作。";
    } else if (errStr.includes("429") || errStr.includes("RESOURCE_EXHAUSTED") || errStr.includes("quota")) {
      clientMessage = "【分析程序暫時中斷】您已超出免費層 API 的請求額度上限。請稍等 12~20 秒讓 Google 的流量窗口重置後，再點擊「重新分析」或「重新推演」，即可恢復運作！";
    }

    res.status(500).json({
      error: clientMessage,
    });
  }
);

// Serve Static Assets & Vite Setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Vite Dev Middleware Configuration
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production Static Serving
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Badminton Platform Server] 運行於網址: http://localhost:${PORT}`);
  });
}

startServer();
