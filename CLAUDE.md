# BadmintonX：羽球知識與分析平台

公開作品集專案。這份文件是開發交接摘要。

## 技術現況
- 前端：React 19、TypeScript、Vite、Tailwind
- 後端：Express（入口 `server.ts`，API 在 `server/`，port 3000），使用 `@google/genai` 呼叫 Gemini
- API：`POST /api/gemini/analyze-star`、`analyze-racket`、`analyze-tactics`、`analyze-qna`、`followup-qna`
- `generateText`（`server/gemini.ts`）：依狀態碼重試，並在多個備用模型間切換
- 知識庫：`src/data/knowledge.ts` 的字串直接串進 system prompt
- 初版由 Google AI Studio 開發

## 已知缺口
- 沒有量測回答品質的方法
- 限流只存在記憶體，沒有每日總量上限
- 前端元件測試只涵蓋 Q&A 追問和語音輸入

## 進度
- 第 1～3 階段的記錄在 `docs/PROGRESS.md`

## 目標
加深技術內容，主打「把 AI 整合進產品」和「測試與自動化」。每項改進都要有可以說明的理由和可量測的結果。

## 建議順序（尚未定案，開工前先討論）
1. 測試與穩定性：API 與重試／備援邏輯的測試（模擬 Gemini，不耗額度）、GitHub Actions、輸入驗證、限流
2. 評估集：一組固定問題和評分標準，記錄現行做法的基準分數
3. 檢索（RAG）：知識庫目前很小，全部放進 prompt 可能就夠。只有在知識庫擴充，或評估顯示有改善時才做，並和基準比較
4. 部署可展示的 demo

在完成檢索之前，不使用「RAG」字樣。

## 合作方式
- 先說明方案和取捨，確認後再改程式
- 一次做一個功能，開分支，附測試
- 改完要解釋程式和架構，讓作者能自己講清楚
- 不提交 `.env`，不把 API key 寫進程式或對話
- 沒有實測的效果不要寫成成果

## 每個階段結束時記錄
在 `docs/PROGRESS.md` 新增一節：改了什麼、為什麼、前後數字、遇到的問題。
