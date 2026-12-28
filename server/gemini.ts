/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from "@google/genai";

// The slice of the SDK this app uses, so tests can pass in a fake.
export interface GeminiClient {
  models: {
    generateContent(params: any): Promise<{ text?: string }>;
  };
}

export type GeminiFailure = "not_configured" | "quota" | "busy" | "timeout" | "empty" | "failed";

// The only error type this module throws. The API layer turns `kind` into a status and message.
export class GeminiError extends Error {
  constructor(readonly kind: GeminiFailure, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "GeminiError";
  }
}

const FALLBACK_MODELS = ["gemini-3.1-flash-lite", "gemini-flash-latest"];
const MAX_ATTEMPTS_PER_MODEL = 3;
// Successful reports took 34-56s when measured (four concurrent requests, one sample each).
export const ATTEMPT_TIMEOUT_MS = 90_000;
export const TOTAL_TIMEOUT_MS = 120_000;

// Lazy-initialized Gemini Client to prevent crashes during startup when key is missing or not configured yet.
let aiClient: GoogleGenAI | null = null;

export function getGeminiClient(): GeminiClient {
  if (aiClient) return aiClient;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new GeminiError("not_configured", "GEMINI_API_KEY is not set");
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

type NextStep = "retry" | "next_model" | "stop";

// The SDK sets `status` on HTTP errors. An error without one means no HTTP response arrived.
function decide(err: unknown): { step: NextStep; kind: GeminiFailure } {
  if (err instanceof GeminiError) return { step: "next_model", kind: err.kind };

  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status !== "number") return { step: "retry", kind: "failed" };
  if (status === 429) return { step: "next_model", kind: "quota" };
  if (status === 503) return { step: "next_model", kind: "busy" };
  if (status === 404) return { step: "next_model", kind: "failed" };
  if (status >= 500) return { step: "retry", kind: "failed" };
  return { step: "stop", kind: "failed" };
}

async function callOnce(ai: GeminiClient, params: any, timeoutMs: number) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new GeminiError("timeout", `no response within ${timeoutMs}ms`));
      controller.abort();
    }, timeoutMs);
  });
  try {
    const request = ai.models.generateContent({
      ...params,
      config: { ...params.config, abortSignal: controller.signal },
    });
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Returns the model's text, retrying and falling back to other models within TOTAL_TIMEOUT_MS.
export async function generateText(
  ai: GeminiClient,
  params: { model: string; contents: any; config?: any }
): Promise<string> {
  const deadline = Date.now() + TOTAL_TIMEOUT_MS;
  let failure = new GeminiError("failed", "no attempt was made");

  for (const model of [params.model, ...FALLBACK_MODELS]) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw failure;

      try {
        const response = await callOnce(ai, { ...params, model }, Math.min(ATTEMPT_TIMEOUT_MS, remaining));
        if (!response.text?.trim()) {
          throw new GeminiError("empty", `${model} returned no text`);
        }
        return response.text;
      } catch (err) {
        const { step, kind } = decide(err);
        const detail = err instanceof Error ? err.message : String(err);
        failure = new GeminiError(kind, detail, { cause: err });
        console.warn(`[Gemini API] ${model} 第 ${attempt} 次失敗 (${kind}, ${step}): ${detail}`);

        if (step === "stop") throw failure;
        if (step === "next_model" || attempt === MAX_ATTEMPTS_PER_MODEL) break;

        // Exponential backoff with a bit of jitter
        const delay = 1000 * Math.pow(1.5, attempt) + Math.random() * 300;
        if (Date.now() + delay >= deadline) throw failure;
        await sleep(delay);
      }
    }
  }

  throw failure;
}
