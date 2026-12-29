/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { MAX_FREE_TEXT } from "../limits.js";

// The part of the Web Speech API used here. TypeScript's DOM types do not include it.
interface Recognition {
  lang: string;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

// Chrome, Edge and Safari may only expose the prefixed name.
const getRecognition = (): (new () => Recognition) | undefined =>
  (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

const DENIED = "無法使用麥克風：權限被拒絕。請在網址列旁的網站權限中允許麥克風，再按一次「語音輸入」。";
const FAILED = "語音辨識失敗，請再試一次，或直接打字。";

const ERRORS: Record<string, string> = {
  "not-allowed": DENIED,
  "service-not-allowed": "瀏覽器不允許使用語音辨識。請檢查瀏覽器和系統的麥克風、語音設定，或直接打字。",
  "no-speech": "沒有聽到聲音，請再試一次。",
  "audio-capture": "找不到麥克風，請確認裝置已連接。",
  network: "語音辨識連不上網路服務，請檢查網路，或直接打字。",
};

// Appends what was said to a text field. It never submits; the user edits and sends.
// Renders nothing when the browser has no speech recognition.
export default function VoiceInputButton({
  setValue,
  disabled = false,
}: {
  setValue: React.Dispatch<React.SetStateAction<string>>;
  disabled?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef<Recognition | null>(null);
  const Speech = getRecognition();

  // Drop the microphone when the field is being submitted or goes away.
  useEffect(() => {
    if (disabled) active.current?.abort();
  }, [disabled]);
  useEffect(() => () => active.current?.abort(), []);

  if (!Speech) return null;

  const start = () => {
    const recognition = new Speech();
    recognition.lang = "zh-TW";
    recognition.onresult = (event) => {
      let spoken = "";
      for (let i = event.resultIndex; i < event.results.length; i++) spoken += event.results[i][0].transcript;
      // maxLength on the textarea does not limit text set from code.
      setValue((current) => (current + spoken).slice(0, MAX_FREE_TEXT));
    };
    recognition.onerror = (event) => {
      if (event.error !== "aborted") setError(ERRORS[event.error] ?? FAILED);
    };
    recognition.onend = () => {
      active.current = null;
      setListening(false);
    };

    setError(null);
    try {
      recognition.start();
    } catch {
      setError(FAILED);
      return;
    }
    active.current = recognition;
    setListening(true);
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => (active.current ? active.current.stop() : start())}
        disabled={disabled}
        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          listening
            ? "bg-red-950/40 border-red-500/50 text-red-300"
            : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
        }`}
      >
        {listening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
        {listening ? "停止聆聽" : "語音輸入"}
      </button>
      {listening && (
        <p role="status" className="text-[11px] text-slate-400">
          聆聽中，請說話…
        </p>
      )}
      {error && (
        <p role="alert" className="text-[11px] text-red-300 leading-relaxed">
          {error}
        </p>
      )}
    </div>
  );
}
