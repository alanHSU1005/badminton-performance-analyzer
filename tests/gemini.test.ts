import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ATTEMPT_TIMEOUT_MS, generateText, TOTAL_TIMEOUT_MS } from "../server/gemini.js";
import { apiError, fakeGemini, silenceLogs } from "./helpers.js";

const PRIMARY = "gemini-3.5-flash";
const FALLBACK_1 = "gemini-3.1-flash-lite";
const FALLBACK_2 = "gemini-flash-latest";

describe("generateText", () => {
  let gemini: ReturnType<typeof fakeGemini>;
  const modelsCalled = () => gemini.generateContent.mock.calls.map(([params]) => params.model);

  // Runs the call to completion on fake time. Resolves to the text or the error.
  const run = async () => {
    const outcome = generateText(gemini.client, { model: PRIMARY, contents: "hi" }).catch((e) => e);
    await vi.runAllTimersAsync();
    return outcome;
  };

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
    expect(await run()).toBe("分析結果");
    expect(modelsCalled()).toEqual([PRIMARY]);
  });

  it.each([
    [429, "RESOURCE_EXHAUSTED"],
    [503, "UNAVAILABLE"],
    [404, "NOT_FOUND"],
  ])("%i 時不重試，直接換備用模型", async (code, status) => {
    gemini.generateContent.mockRejectedValueOnce(apiError(code, status));
    expect(await run()).toBe("分析結果");
    expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1]);
  });

  it.each([
    ["斷線", new TypeError("fetch failed")],
    ["500", apiError(500, "INTERNAL")],
    ["502", apiError(502, "BAD_GATEWAY")],
    ["504", apiError(504, "DEADLINE_EXCEEDED")],
  ])("%s 時先重試同一模型", async (_name, error) => {
    gemini.generateContent.mockRejectedValueOnce(error);
    expect(await run()).toBe("分析結果");
    expect(modelsCalled()).toEqual([PRIMARY, PRIMARY]);
  });

  it("持續斷線時每個模型各試 3 次", async () => {
    gemini.generateContent.mockRejectedValue(new TypeError("fetch failed"));
    expect(await run()).toMatchObject({ name: "GeminiError", kind: "failed" });
    expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1, FALLBACK_2].flatMap((m) => [m, m, m]));
  });

  it("重試前會等待", async () => {
    gemini.generateContent.mockRejectedValueOnce(new TypeError("fetch failed"));
    const result = generateText(gemini.client, { model: PRIMARY, contents: "hi" });
    await vi.advanceTimersByTimeAsync(1400);
    expect(modelsCalled()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(modelsCalled()).toHaveLength(2);
    await expect(result).resolves.toBe("分析結果");
  });

  it.each([400, 401, 403])("%i 時立即停止", async (code) => {
    // The message mentions "limit" on purpose: only the status should matter.
    gemini.generateContent.mockRejectedValue(apiError(code, "INVALID", "limit"));
    expect(await run()).toMatchObject({ kind: "failed" });
    expect(modelsCalled()).toEqual([PRIMARY]);
  });

  it.each([
    [429, "quota"],
    [503, "busy"],
  ])("所有模型都回 %i 時，錯誤類別為 %s", async (code, kind) => {
    gemini.generateContent.mockRejectedValue(apiError(code, "X"));
    expect(await run()).toMatchObject({ kind });
    expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1, FALLBACK_2]);
  });

  it("模型沒有回文字時換備用模型", async () => {
    gemini.generateContent.mockResolvedValueOnce({ text: " " });
    expect(await run()).toBe("分析結果");
    expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1]);
  });

  it("單次逾時會取消請求並換備用模型", async () => {
    gemini.generateContent.mockReturnValueOnce(new Promise(() => {}));
    const result = generateText(gemini.client, { model: PRIMARY, contents: "hi" });
    await vi.advanceTimersByTimeAsync(ATTEMPT_TIMEOUT_MS - 1);
    expect(modelsCalled()).toEqual([PRIMARY]);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe("分析結果");
    expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1]);
    expect(gemini.generateContent.mock.calls[0][0].config.abortSignal.aborted).toBe(true);
  });

  it("持續沒有回應時，在總時限結束", async () => {
    gemini.generateContent.mockReturnValue(new Promise(() => {}));
    const start = Date.now();
    expect(await run()).toMatchObject({ kind: "timeout" });
    expect(Date.now() - start).toBe(TOTAL_TIMEOUT_MS);
    expect(modelsCalled()).toEqual([PRIMARY, FALLBACK_1]);
  });
});
