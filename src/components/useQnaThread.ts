/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useRef, useState } from "react";
import { MAX_ANSWER_TEXT, MAX_FOLLOWUPS } from "../limits.js";

export interface QnaTurn {
  question: string;
  answer: string;
}

// turns[0] is the first diagnosis; the rest are follow-ups.
export interface QnaThread {
  category: string;
  turns: QnaTurn[];
}

async function ask(path: string, body: unknown): Promise<string> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "連線 Gemini 發生錯誤");
  return data.result;
}

const message = (err: unknown) => (err instanceof Error && err.message) || "系統繁忙中，請稍候重試。";

// The Q&A conversation. It lives only in the browser and is sent back with each follow-up.
export function useQnaThread() {
  const [thread, setThread] = useState<QnaThread | null>(null);
  const [loading, setLoading] = useState(false);
  const [startedAt, setStartedAt] = useState<number>();
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  // Bumped whenever the conversation is thrown away, so a late reply to it is ignored.
  const session = useRef(0);

  const reset = () => {
    session.current += 1;
    setThread(null);
    setLoading(false);
    setError(null);
    setDraft("");
    setFollowUpLoading(false);
    setFollowUpError(null);
  };

  // Starts a new conversation. Resolves to true once its first answer is shown.
  const diagnose = async (category: string, struggle: string) => {
    reset();
    const id = session.current;
    setStartedAt(Date.now());
    setLoading(true);
    try {
      const answer = await ask("/api/gemini/analyze-qna", { category, struggleDescription: struggle });
      if (id !== session.current) return false;
      setThread({ category, turns: [{ question: struggle, answer }] });
      return true;
    } catch (err) {
      console.error(err);
      if (id === session.current) setError(message(err));
      return false;
    } finally {
      if (id === session.current) setLoading(false);
    }
  };

  const followUpsLeft = thread ? MAX_FOLLOWUPS - (thread.turns.length - 1) : MAX_FOLLOWUPS;

  const followUp = async () => {
    const question = draft.trim();
    if (!thread || !question || followUpLoading || followUpsLeft <= 0) return;
    const id = session.current;
    setFollowUpLoading(true);
    setFollowUpError(null);
    try {
      const answer = await ask("/api/gemini/followup-qna", {
        category: thread.category,
        history: thread.turns.map((turn) => ({ question: turn.question, answer: turn.answer.slice(0, MAX_ANSWER_TEXT) })),
        question,
      });
      if (id !== session.current) return;
      setThread({ ...thread, turns: [...thread.turns, { question, answer }] });
      setDraft("");
    } catch (err) {
      // The draft stays in the box so it can be sent again.
      console.error(err);
      if (id === session.current) setFollowUpError(message(err));
    } finally {
      if (id === session.current) setFollowUpLoading(false);
    }
  };

  return {
    thread,
    loading,
    startedAt,
    error,
    diagnose,
    reset,
    draft,
    setDraft,
    followUp,
    followUpsLeft,
    followUpLoading,
    followUpError,
  };
}
