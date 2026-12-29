/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { RotateCcw, Send } from "lucide-react";
import { MAX_FOLLOWUPS, MAX_FREE_TEXT } from "../limits.js";
import { MarkdownRenderer, SportButton } from "./UiComponents.js";
import VoiceInputButton from "./VoiceInputButton.js";
import type { useQnaThread } from "./useQnaThread.js";

// The follow-up conversation under the first diagnosis.
export default function QnaFollowUp({
  qna,
  onRestart,
}: {
  qna: ReturnType<typeof useQnaThread>;
  onRestart: () => void;
}) {
  const { thread, draft, setDraft, followUp, followUpsLeft, followUpLoading, followUpError } = qna;
  if (!thread) return null;

  const restart = (
    <SportButton variant="secondary" onClick={onRestart} className="text-xs px-4 py-2">
      <RotateCcw className="w-3.5 h-3.5" /> 重新開始
    </SportButton>
  );

  return (
    <div className="pt-4 border-t border-slate-800 space-y-4">
      {thread.turns.slice(1).map((turn, i) => (
        <div key={i} className="space-y-2">
          <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-xl border border-lime-800/40 bg-lime-950/30 px-3 py-2 text-xs md:text-sm text-lime-100">
            {turn.question}
          </p>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <MarkdownRenderer content={turn.answer} />
          </div>
        </div>
      ))}

      {followUpsLeft > 0 ? (
        <div className="space-y-2">
          <label htmlFor="qna-followup" className="text-[11px] font-bold text-slate-400 block">
            繼續追問（還可以問 {followUpsLeft} 次）
          </label>
          <textarea
            id="qna-followup"
            rows={2}
            maxLength={MAX_FREE_TEXT}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={followUpLoading}
            placeholder="例如：第二個步驟做的時候，手肘應該抬多高？"
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs text-white focus:outline-none focus:border-lime-500/50 disabled:opacity-60"
          />
          {followUpLoading && (
            <p role="status" className="text-[11px] text-lime-400 animate-pulse">
              教練回覆中…
            </p>
          )}
          {followUpError && (
            <p role="alert" className="text-[11px] text-red-300">
              {followUpError}
            </p>
          )}
          <div className="flex flex-wrap items-start gap-2">
            <VoiceInputButton setValue={setDraft} disabled={followUpLoading} />
            <SportButton onClick={followUp} disabled={followUpLoading || !draft.trim()} className="text-xs px-4 py-2">
              <Send className="w-3.5 h-3.5" /> 送出追問
            </SportButton>
            <div className="ml-auto">{restart}</div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-slate-400">已用完 {MAX_FOLLOWUPS} 次追問。按「重新開始」可以問新的問題。</p>
          {restart}
        </div>
      )}
    </div>
  );
}
