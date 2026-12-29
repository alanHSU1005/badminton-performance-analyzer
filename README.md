# 羽球知識與表現分析平台（BadmintonX）

結合 **React + Express + Gemini API** 的羽球知識與表現分析平台，內建領域知識庫（球星風格、球拍參數、對戰策略、技術糾錯），協助球友完成球星打法配對、球拍規格推薦、雙人對戰戰術推演與細緻動作診斷。

## 核心功能

1. **認識羽球球星與風格配對（Star Matcher）**
   - 收錄 **17 位**單打、雙打與混雙名將資料卡，支援分類篩選（全部／單打／雙打與混雙）及詳細資訊彈窗。
   - 可套用預設打法或輸入個人球風描述，由後端結合球星知識庫配對最契合的球星，並產出專屬訓練建議。

2. **選擇第一隻球拍（Racket Advisor）**
   - 依據打法傾向、手臂力量、球齡經驗與單／雙打類型，即時計算建議重量（U 數）、中桿硬度、平衡點與球線磅數範圍。
   - 可進一步產生結合人體工學與擊球力學分析的裝備配置報告。

3. **技術與戰術大補帖（Tactical Specialist）**
   - **雙人對戰戰術沙盤**：設定己方與對手的打法、持拍慣用手、體型，並支援填寫「自訂實戰困局／痛點」作為最高優先解決方針，生成進攻、防守與禁忌球路建議。
   - **動作修正 Q&A 門診**：涵蓋 **4 大技術類別**與常見瓶頸快速套入，提供動作漏洞診斷、矯正步驟與場外自主練習建議。可針對同一個問題**追問最多 5 次**，或按「重新開始」。

4. **羽球人最常踩雷的十大誤區**
   - 側邊欄內建互動式誤區對照卡片，方便快速切換與複習基礎觀念。

5. **語音輸入**
   - 自由文字輸入框可用瀏覽器內建的語音辨識（zh-TW）填入文字，修改後再自行送出。瀏覽器不支援時不顯示按鈕。
   - 需要 `localhost` 或 HTTPS。部分瀏覽器（例如 Chrome）會把聲音送到瀏覽器廠商的伺服器辨識。

## 技術架構

- **前端**：React 19、TypeScript、Vite 6、Tailwind CSS v4、Motion、Lucide React
- **後端**：Express 4、`@google/genai`、dotenv
- **模型與容錯機制**：預設呼叫 `gemini-3.5-flash`，額度用盡（429）、忙碌（503）、模型不存在（404）或逾時會切換至備援模型（`gemini-3.1-flash-lite`、`gemini-flash-latest`）；斷線與其他 5xx 錯誤會先重試同一模型，最多 3 次；金鑰錯誤等 4xx 立即停止。單次逾時 90 秒，總時限 120 秒。
- **輸入驗證與限流**：以 Zod 驗證輸入；每個 IP 每分鐘最多 10 次分析（含追問）。

## API 端點

| 方法 | 路徑 | 說明 |
| :--- | :--- | :--- |
| `POST` | `/api/gemini/analyze-star` | 根據使用者球風描述配對羽球球星與給予建議 |
| `POST` | `/api/gemini/analyze-racket` | 根據問卷參數分析並推薦球拍重量、平衡點、中桿與磅數 |
| `POST` | `/api/gemini/analyze-tactics` | 對比雙方條件與自訂困局，生成克制戰術藍圖 |
| `POST` | `/api/gemini/analyze-qna` | 針對特定技術類別與瓶頸產出動作矯正建議 |
| `POST` | `/api/gemini/followup-qna` | 附上先前對話追問，回答簡短；紀錄最多 5 組問答 |

## 專案結構

```text
.
├── index.html                  # HTML 入口
├── metadata.json               # 專案中繼資訊
├── package.json                # 套件與腳本設定
├── server.ts                   # 啟動入口：環境變數、Vite 中介層與靜態檔
├── server/
│   ├── app.ts                  # Express API 與錯誤處理
│   ├── gemini.ts               # Gemini client、重試與備援模型
│   └── schemas.ts              # API 輸入驗證
├── tests/                      # API、備援邏輯與元件測試（模擬 Gemini 和語音辨識）
├── .github/workflows/ci.yml    # GitHub Actions
├── .env.example                # 環境變數範本
├── .gitignore
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── src/
    ├── App.tsx                 # 主版面、側邊導覽與十大誤區卡片
    ├── main.tsx                # React 掛載入口
    ├── index.css               # 全域樣式（Tailwind CSS v4）
    ├── types.ts                # 共用型別定義
    ├── components/
    │   ├── StarTwin.tsx        # 球星展示與風格配對
    │   ├── RacketAdvisor.tsx   # 球拍問卷、即時估算與分析報告
    │   ├── TacticalAdvisor.tsx # 雙人戰術沙盤與動作修正 Q&A
    │   ├── QnaFollowUp.tsx     # 追問對話畫面
    │   ├── useQnaThread.ts     # Q&A 對話狀態與 API 呼叫
    │   ├── VoiceInputButton.tsx # 語音輸入按鈕
    │   └── UiComponents.tsx    # 共用 UI 與 Markdown 渲染元件
    └── data/
        ├── knowledge.ts        # 注入提示詞的羽球領域知識庫
        └── static.ts           # 球星卡片、對手範本與技術分類靜態資料
```

## 本機執行方式

### 1. 安裝相依套件

```bash
npm install
```

### 2. 設定環境變數

複製 `.env.example` 為 `.env`，並填入您的 Gemini API Key：

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"
```

> 請勿將 `.env` 或任何真實 API Key 提交至版本控制。`.gitignore` 已預設排除 `.env*`（僅保留 `.env.example`）。

### 3. 啟動開發伺服器

```bash
npm run dev
```

啟動後於瀏覽器開啟 `http://localhost:3000`。

## 常用指令

| 指令 | 說明 |
| :--- | :--- |
| `npm run dev` | 啟動開發伺服器（Express + Vite Middleware，連接埠 3000） |
| `npm run build` | 建置前端靜態檔與打包後端至 `dist/` |
| `npm run start` | 以正式模式執行打包後的伺服器（`node dist/server.cjs`） |
| `npm run lint` | 執行 TypeScript 型別檢查（`tsc --noEmit`） |
| `npm test` | 執行測試，不需要 API Key，也不會呼叫 Gemini |
| `npm run test:coverage` | 執行測試並輸出 `server/` 的覆蓋率 |

## 授權

原始碼檔案採用 Apache-2.0 授權標註。
