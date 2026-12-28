import type { AddressInfo } from "node:net";
import { createApp } from "../server/app.js";
import type { GeminiClient } from "../server/gemini.js";
import type { EvalCase } from "./cases.js";

export interface Attempt {
  model: string;
  // The version Gemini says it served. It differs from `model` for aliases such as gemini-flash-latest.
  modelVersion?: string;
  ms: number;
  tokens?: number;
  // "ok", an HTTP status, "empty", or "no_response". Raw messages are left out: these files are public.
  outcome: string | number;
}

export interface Answer {
  text: string;
  model: string;
  modelVersion?: string;
  usedFallback: boolean;
  ms: number;
  attempts: Attempt[];
}

export class CollectError extends Error {}

function recordingClient(client: GeminiClient) {
  const attempts: Attempt[] = [];
  const recorder: GeminiClient = {
    models: {
      async generateContent(params) {
        const started = Date.now();
        const attempt: Attempt = { model: params.model, ms: 0, outcome: "no_response" };
        attempts.push(attempt);
        try {
          const response: any = await client.models.generateContent(params);
          attempt.modelVersion = response.modelVersion;
          attempt.tokens = response.usageMetadata?.totalTokenCount;
          attempt.outcome = response.text?.trim() ? "ok" : "empty";
          return response;
        } catch (err) {
          const status = (err as { status?: unknown } | null)?.status;
          if (typeof status === "number") attempt.outcome = status;
          throw err;
        } finally {
          attempt.ms = Date.now() - started;
        }
      },
    },
  };
  return { recorder, attempts };
}

// Asks one question through the real API, so validation, prompts, retries and fallbacks all apply.
// Each call builds its own app: attempts stay separate and the per-minute rate limit never applies.
export async function collectAnswer(evalCase: EvalCase, client: GeminiClient): Promise<Answer> {
  const { recorder, attempts } = recordingClient(client);
  const server = createApp({ getClient: () => recorder }).listen(0, "127.0.0.1");
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const { port } = server.address() as AddressInfo;
    const started = Date.now();
    const response = await fetch(`http://127.0.0.1:${port}/api/gemini/${evalCase.api}`, {
      method: "POST",
      headers: { "content-type": "application/json", connection: "close" },
      body: JSON.stringify(evalCase.input),
    });
    const body = (await response.json()) as { result?: string; error?: string };
    if (!response.ok || !body.result) {
      const tried = attempts.map((attempt) => `${attempt.model}: ${attempt.outcome}`).join(", ");
      throw new CollectError(`HTTP ${response.status} ${body.error ?? ""} (${tried})`);
    }
    // generateText stops at the first usable response, so that attempt is the one that answered.
    const answered = attempts.find((attempt) => attempt.outcome === "ok")!;
    return {
      text: body.result,
      model: answered.model,
      modelVersion: answered.modelVersion,
      usedFallback: answered.model !== attempts[0].model,
      ms: Date.now() - started,
      attempts,
    };
  } finally {
    server.close();
  }
}
