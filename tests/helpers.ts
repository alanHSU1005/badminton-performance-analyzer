import { ApiError } from "@google/genai";
import { vi } from "vitest";

// Same shape the SDK throws: an ApiError whose message is the JSON error body.
export function apiError(code: number, status: string, message = status) {
  return new ApiError({
    status: code,
    message: JSON.stringify({ error: { code, status, message } }),
  });
}

// Stands in for the Gemini SDK, so tests never use the network or quota.
export function fakeGemini() {
  const generateContent = vi.fn(async (_params: any): Promise<{ text?: string }> => ({ text: "分析結果" }));
  return { client: { models: { generateContent } }, generateContent };
}

export function silenceLogs() {
  for (const method of ["log", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation(() => {});
  }
}
