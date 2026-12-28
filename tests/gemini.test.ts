import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callGeminiWithRetry } from "../server/gemini.js";
import { apiError, fakeGemini, silenceLogs } from "./helpers.js";

const PRIMARY = "gemini-3.5-flash";
const FALLBACK_1 = "gemini-3.1-flash-lite";
const FALLBACK_2 = "gemini-flash-latest";

describe("callGeminiWithRetry", () => {
  let gemini: ReturnType<typeof fakeGemini>;
  const modelsCalled = () => gemini.generateContent.mock.calls.map(([params]) => params.model);
  const call = () => callGeminiWithRetry(gemini.client, { model: PRIMARY, contents: "hi" });

  beforeEach(() => {
    vi.useFakeTimers();
    silenceLogs();
    gemini = fakeGemini();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("成功時只呼叫主要模型一次", async () => {
    await expect(call()).resolves.toEqual({ text: "分析結果" });
    expect(modelsCalled()).toEqual([PRIMARY]);
  });

  it.each([
    [429, "RESOURCE_EXHAUSTED"],
    [503, "UNAVAILABLE"],
  ])("%i 時不重試，直接換備用模型", async (code, status) => {
    gemini.generateContent.mockRejectedValueOnce(apiError(code, status));
    await expect(call()).resolves.toEqual({ text: "分析結果" });
    expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1]);
  });

  it("所有模型都失敗時丟出最後一個錯誤", async () => {
    const last = apiError(503, "UNAVAILABLE");
    gemini.generateContent
      .mockRejectedValueOnce(apiError(429, "RESOURCE_EXHAUSTED"))
      .mockRejectedValueOnce(apiError(429, "RESOURCE_EXHAUSTED"))
      .mockRejectedValueOnce(last);
    await expect(call()).rejects.toBe(last);
    expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1, FALLBACK_2]);
  });

  it("錯誤訊息含 timeout 時，等待後重試同一模型", async () => {
    gemini.generateContent.mockRejectedValueOnce(new Error("request timeout"));
    const result = call();
    await vi.advanceTimersByTimeAsync(1000);
    expect(modelsCalled()).toEqual([PRIMARY]);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(result).resolves.toEqual({ text: "分析結果" });
    expect(modelsCalled()).toEqual([PRIMARY, PRIMARY]);
  });

  // 記錄目前的問題行為，fix/gemini-retry 會修正並更新這些測試。
  describe("已知問題", () => {
    it("斷線（fetch failed）時沒有重試同一模型", async () => {
      gemini.generateContent.mockRejectedValue(new TypeError("fetch failed"));
      await expect(call()).rejects.toThrow("fetch failed");
      expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1, FALLBACK_2]);
    });

    it("金鑰錯誤時仍把三個模型各試一次", async () => {
      gemini.generateContent.mockRejectedValue(apiError(400, "INVALID_ARGUMENT", "API key not valid."));
      await expect(call()).rejects.toThrow("API key not valid");
      expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1, FALLBACK_2]);
    });
  });
});
