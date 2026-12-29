/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { User, Sparkles, MessageCircle, Star, Shuffle, ShieldAlert } from "lucide-react";
import { BADMINTON_STARS } from "../data/static.js";
import { MAX_FREE_TEXT } from "../limits.js";
import { SportCard, SportButton, SectionHeader, BadmintonLoader, ErrorBanner, MarkdownRenderer } from "./UiComponents.js";
import VoiceInputButton from "./VoiceInputButton.js";

const PRESET_STYLES = [
  {
    title: "全力重殺型",
    description: "我身高較高、力量很大，極度喜歡在後場雙腳起跳實施暴力重殺。",
  },
  {
    title: "靈活多變/平抽疾速型",
    description: "我不崇尚盲目殺球，更擅長用拉吊與精妙假動作控制網前；同時移動極其敏捷，喜愛中前場平抽快擋與疾速搏殺。",
  },
  {
    title: "磨人持久戰/頂級防守型",
    description: "我跑動極為頑強，體力充沛，習慣不失誤把所有球都接回去，以穩定的四角拉吊磨乾對手的體力和意志。",
  }
];

export default function StarTwin() {
  const [styleDescription, setStyleDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedStarDetail, setSelectedStarDetail] = useState<typeof BADMINTON_STARS[0] | null>(null);
  const [filterCategory, setFilterCategory] = useState<"all" | "singles" | "doubles">("all");

  const filteredStars = filterCategory === "all"
    ? BADMINTON_STARS
    : BADMINTON_STARS.filter((star) => star.category === filterCategory);

  const handleMatchTwin = async (desc: string) => {
    if (!desc.trim()) return;
    setLoading(true);
    setResult(null);
    setError(null);

    try {
      const response = await fetch("/api/gemini/analyze-star", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ styleDescription: desc }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "連線 Gemini 發生錯誤");
      }
      setResult(data.result);
      
      // Auto scroll to result wrapper
      setTimeout(() => {
        const el = document.getElementById("star-twin-result");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "系統繁忙中，請稍候重試。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-10">
      <SectionHeader
        title="認識羽球球星與風格配對"
        subtitle="深入閱覽當今與歷史羽壇傳奇球星的打法奧義，引進 Gemini 智慧分析，比對您自訂的打法本色，找出您的羽球「雙胞胎」！"
        icon={<Star className="w-5 h-5" />}
      />

      {/* Grid of Famous Stars */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <span className="text-lime-400">⚡</span> 名宿與現役頂尖球星（點擊卡片看詳細分析）
          </h3>
          <div className="flex bg-slate-900 border border-slate-800 p-1 rounded-xl self-start sm:self-auto shrink-0">
            {(["all", "singles", "doubles"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  filterCategory === cat
                    ? "bg-slate-800 text-lime-400 shadow-sm border border-slate-700/50"
                    : "text-slate-400 hover:text-white border border-transparent"
                }`}
              >
                {cat === "all" ? "全部球星" : cat === "singles" ? "單打名將" : "雙打與混雙"}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredStars.map((star) => (
            <motion.div
              key={star.id}
              whileHover={{ y: -5, scale: 1.01 }}
              onClick={() => setSelectedStarDetail(star)}
              className="group cursor-pointer bg-slate-900 border border-slate-800 hover:border-lime-500/50 hover:bg-slate-900/90 rounded-xl p-4 transition-all duration-300 relative flex flex-col justify-between h-full"
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <span className="text-3xl p-1.5 bg-slate-800 rounded-lg group-hover:bg-lime-950/40 group-hover:text-lime-400 transition-colors duration-300">
                    {star.avatar}
                  </span>
                  <span className="text-xs px-2.5 py-1 bg-slate-800 rounded-full text-slate-400 group-hover:bg-slate-700 font-mono">
                    {star.country}
                  </span>
                </div>
                <h4 className="text-md font-bold text-white group-hover:text-lime-300 transition-colors duration-300">
                  {star.name}
                </h4>
                <p className="text-xs font-medium text-slate-500 mt-1">{star.specs}</p>
                <p className="text-xs text-slate-300 mt-3 line-clamp-3 leading-relaxed">
                  {star.style}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800/60">
                <span className="text-xs text-slate-500 block">愛用神拍：</span>
                <span className="text-xs font-mono font-semibold text-lime-400">{star.weapon}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Pop-up Star detail Modal */}
      <AnimatePresence>
        {selectedStarDetail && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl relative"
            >
              <div className="bg-gradient-to-r from-lime-950/40 to-teal-950/20 p-6 border-b border-slate-800">
                <div className="flex items-center gap-4">
                  <span className="text-5xl">{selectedStarDetail.avatar}</span>
                  <div>
                    <h3 className="text-xl font-extrabold text-white">{selectedStarDetail.name}</h3>
                    <p className="text-xs text-lime-400 font-mono font-medium">{selectedStarDetail.country}</p>
                  </div>
                </div>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <h5 className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-1.5">物理規格與特點</h5>
                  <p className="text-sm font-medium text-slate-300">{selectedStarDetail.specs}</p>
                </div>
                <div>
                  <h5 className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-1.5">專長戰術風格</h5>
                  <p className="text-sm text-slate-300 leading-relaxed bg-slate-950/50 p-3 rounded-lg border border-slate-800/80">{selectedStarDetail.style}</p>
                </div>
                <div>
                  <h5 className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-1.5">球技核心標籤</h5>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {selectedStarDetail.tags.map(t => (
                      <span key={t} className="text-xs px-2.5 py-1 bg-lime-950/30 border border-lime-800/40 text-lime-400 rounded-md font-semibold">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <h5 className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-1.5">經典代表性球拍</h5>
                  <p className="text-sm text-lime-400 font-mono font-bold">🏸 {selectedStarDetail.weapon}</p>
                </div>
              </div>
              <div className="p-4 bg-slate-950/50 border-t border-slate-800 text-right">
                <button
                  onClick={() => setSelectedStarDetail(null)}
                  className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all"
                >
                  關閉
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Finding My Star Twin Analyzer Form */}
      <SportCard className="p-6 md:p-8 bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lime-950/40 border border-lime-800 text-lime-400 text-xs font-extrabold tracking-wide uppercase mb-3">
              <Sparkles className="w-3.5 h-3.5" /> Star Twin Matchmaker
            </span>
            <h3 className="text-xl md:text-2xl font-black text-white">
              誰是您的奧運金牌雙胞胎？
            </h3>
            <p className="text-xs md:text-sm text-slate-400 mt-2 max-w-xl mx-auto">
              填寫您喜愛的球路喜好，或是直接挑選下方預設風格，球星比對機器人將結合羽球知識庫進行最契合您的本色球星比對！
            </p>
          </div>

          {/* Preset Buttons for Quick Testing */}
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-2 flex items-center gap-1">
              <Shuffle className="w-3.5 h-3.5 text-lime-400" /> 一鍵選擇風格預設：
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PRESET_STYLES.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => setStyleDescription(preset.description)}
                  className="p-2 text-left bg-slate-850 hover:bg-slate-800 border border-slate-850 hover:border-lime-500/30 rounded-xl transition-all duration-200"
                >
                  <span className="text-xs font-black text-white block">{preset.title}</span>
                  <span className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{preset.description}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleMatchTwin(styleDescription);
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="styleDesc" className="text-xs font-black text-slate-400 uppercase tracking-widest block mb-2">
                打法及球風完整刻畫：
              </label>
              <textarea
                id="styleDesc"
                rows={4}
                maxLength={MAX_FREE_TEXT}
                value={styleDescription}
                onChange={(e) => setStyleDescription(e.target.value)}
                placeholder="例如：我通常都跟朋友打拉吊，但我特別喜歡冷不防地上網搓小球，或者等對手回半場高球時起跳大力扣殺。我的步法比較一搬，高遠球沒辦法輕鬆打到底線..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-white text-sm focus:outline-none focus:border-lime-500/80 focus:ring-1 focus:ring-lime-500/80 transition-all font-sans leading-relaxed"
                required
              />
              <div className="mt-2">
                <VoiceInputButton setValue={setStyleDescription} disabled={loading} />
              </div>
            </div>

            <div className="flex justify-end">
              <SportButton
                type="submit"
                disabled={loading || !styleDescription.trim()}
                className="w-full md:w-auto"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                進行球星相似性比對
              </SportButton>
            </div>
          </form>

          {/* Result Display container */}
          <div id="star-twin-result" className="pt-2">
            <AnimatePresence mode="wait">
              {loading && <BadmintonLoader message="正在依球星知識庫比對您的球風..." />}
              {error && <ErrorBanner message={error} onRetry={() => handleMatchTwin(styleDescription)} />}

              {result && !loading && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="bg-slate-950/60 border-2 border-lime-500/20 rounded-2xl p-6 md:p-8 space-y-6 shadow-inner"
                >
                  <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                    <div className="p-2 bg-lime-500 text-slate-950 rounded-lg shrink-0">
                      <User className="w-5 h-5 font-bold" />
                    </div>
                    <div>
                      <h4 className="text-md md:text-lg font-black text-white">智慧教練分析結果</h4>
                      <p className="text-xs text-lime-400">Gemini-3.5-Flash 知識庫技術診斷</p>
                    </div>
                  </div>

                  <MarkdownRenderer content={result} />

                  <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                    <span className="flex items-center gap-1.5"><ShieldAlert className="w-3.5 h-3.5 text-slate-600" /> 本數據庫來自於 Olympic & Badminton Star Analysis</span>
                    <span>比對成功 🏅</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </SportCard>
    </div>
  );
}
