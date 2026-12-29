/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Swords, HelpCircle, Activity, ShieldCheck, Play, ArrowRightLeft, User, Crosshair, Users } from "lucide-react";
import { PRESET_TACTICS_OPPONENTS, SKILL_CATEGORIES } from "../data/static.js";
import { MAX_FREE_TEXT } from "../limits.js";
import { SportCard, SportButton, SectionHeader, BadmintonLoader, ErrorBanner, MarkdownRenderer } from "./UiComponents.js";
import QnaFollowUp from "./QnaFollowUp.js";
import VoiceInputButton from "./VoiceInputButton.js";
import { useQnaThread } from "./useQnaThread.js";

export default function TacticalAdvisor() {
  const [activeSubTab, setActiveSubTab] = useState<"tactics" | "qna">("tactics");

  // Sub-feature A state (Tactics)
  const [userStyle, setUserStyle] = useState("Balanced");
  const [userHanded, setUserHanded] = useState("Right");
  const [userHeight, setUserHeight] = useState("Average");
  const [oppStyle, setOppStyle] = useState("tall_slow");
  const [oppHanded, setOppHanded] = useState("Right");
  const [customDilemma, setCustomDilemma] = useState("");
  const [tacticsLoading, setTacticsLoading] = useState(false);
  const [tacticsStartedAt, setTacticsStartedAt] = useState<number>();
  const [tacticsResult, setTacticsResult] = useState<string | null>(null);
  const [tacticsError, setTacticsError] = useState<string | null>(null);

  // Sub-feature B state (Technical Q&A)
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [customStruggle, setCustomStruggle] = useState("");
  // Held here, not in the Q&A sub-tab, so switching sub-tabs keeps the conversation.
  const qna = useQnaThread();

  const selectedCategory = SKILL_CATEGORIES[activeCategoryIndex];

  const handleTacticsAnalysis = async () => {
    setTacticsStartedAt(Date.now());
    setTacticsLoading(true);
    setTacticsResult(null);
    setTacticsError(null);

    const actualOppPreset = PRESET_TACTICS_OPPONENTS.find(o => o.value === oppStyle)?.label || oppStyle;

    try {
      const response = await fetch("/api/gemini/analyze-tactics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userSetup: {
            playingStyle: userStyle,
            handedness: userHanded === "Right" ? "右手持拍" : "左手持拍",
            bodyType: userHeight === "Tall" ? "高大體型" : userHeight === "Short" ? "矮小靈活" : "適中體格",
          },
          opponentSetup: {
            styleAndBody: actualOppPreset,
            handedness: oppHanded === "Right" ? "右手持拍" : "左手持拍",
          },
          customDilemma: customDilemma,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "連線 Gemini 發生錯誤");
      }
      setTacticsResult(data.result);

      // Scroll to result wrapper
      setTimeout(() => {
        const el = document.getElementById("tactics-result-wrapper");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err: any) {
      console.error(err);
      setTacticsError(err.message || "系統繁忙中，請稍候重試。");
    } finally {
      setTacticsLoading(false);
    }
  };

  const handleQnaAnalysis = async (struggleText: string) => {
    if (!struggleText.trim()) return;
    if (!(await qna.diagnose(selectedCategory.name, struggleText))) return;

    // Scroll to qna result
    setTimeout(() => {
      const el = document.getElementById("qna-result-wrapper");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  const restartQna = () => {
    qna.reset();
    setCustomStruggle("");
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="表現分析師之技術大補帖"
        subtitle="由專業表現分析師坐鎮。提供『戰術戰略分析對局板』與『技術診斷Q&A門診』，為您的羽球升級之路開處方。"
        icon={<Swords className="w-5 h-5" />}
      />

      {/* Sub tabs selection */}
      <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1.5 max-w-md mx-auto">
        <button
          onClick={() => setActiveSubTab("tactics")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold text-xs md:text-sm cursor-pointer transition-all ${
            activeSubTab === "tactics"
              ? "bg-gradient-to-r from-lime-500/10 to-teal-500/10 border border-lime-500/30 text-lime-400"
              : "text-slate-400 hover:text-white border border-transparent"
          }`}
        >
          <Crosshair className="w-4 h-4 shrink-0" />
          雙人對戰戰術沙盤 (A)
        </button>
        <button
          onClick={() => setActiveSubTab("qna")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold text-xs md:text-sm cursor-pointer transition-all ${
            activeSubTab === "qna"
              ? "bg-gradient-to-r from-lime-500/10 to-teal-500/10 border border-lime-500/30 text-lime-400"
              : "text-slate-400 hover:text-white border border-transparent"
          }`}
        >
          <HelpCircle className="w-4 h-4 shrink-0" />
          動作修正Q&A門診 (B)
        </button>
      </div>

      <AnimatePresence mode="wait">
        {/* SUB TAB A: Matchup strategist */}
        {activeSubTab === "tactics" && (
          <motion.div
            key="tactics-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Profile A: USER */}
              <SportCard className="p-5 bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/80 relative">
                <div className="absolute top-2 right-3 text-[10px] font-mono tracking-widest text-[#2563EB]/40 font-bold uppercase select-none">Player A</div>
                
                <h4 className="text-sm font-black text-white mb-4 flex items-center gap-2 uppercase tracking-wide">
                  <span className="p-1 bg-lime-500/15 text-lime-400 border border-lime-500/20 rounded">
                    <User className="w-4 h-4 shrink-0" />
                  </span>
                  您自身的球風與體型特徵
                </h4>

                <div className="space-y-4">
                  {/* Style */}
                  <div>
                    <label className="text-[10px] font-black font-mono tracking-widest text-slate-400 uppercase block mb-1.5">打法傾向：</label>
                    <select
                      value={userStyle}
                      onChange={(e) => setUserStyle(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-slate-700"
                    >
                      <option value="Balanced">拉吊防守 / 太極控制均衡型</option>
                      <option value="Aggressive">重砲轟擊 / 進攻型打法</option>
                      <option value="Speed">音速移動 / 平抽平擋平推速度流</option>
                    </select>
                  </div>

                  {/* Handedness */}
                  <div>
                    <label className="text-[10px] font-black font-mono tracking-widest text-slate-400 uppercase block mb-1.5">持拍習慣：</label>
                    <div className="grid grid-cols-2 gap-2">
                      {["Right", "Left"].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setUserHanded(h)}
                          className={`py-2 rounded-lg font-bold text-xs cursor-pointer border ${
                            userHanded === h
                              ? "bg-lime-950/20 border-lime-500/50 text-lime-400"
                              : "bg-slate-950/40 border-slate-850 text-slate-400 hover:border-slate-800"
                          }`}
                        >
                          {h === "Right" ? "右手持拍" : "左手持拍 (左撇子)"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Stature */}
                  <div>
                    <label className="text-[10px] font-black font-mono tracking-widest text-slate-400 uppercase block mb-1.5">身高體型：</label>
                    <select
                      value={userHeight}
                      onChange={(e) => setUserHeight(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-slate-700"
                    >
                      <option value="Average">一般適中體格</option>
                      <option value="Tall">高大體型 (183cm 以上，覆蓋廣)</option>
                      <option value="Short">矮小精幹 (172cm 以下，平抽敏捷)</option>
                    </select>
                  </div>
                </div>
              </SportCard>

              {/* Profile B: OPPONENT */}
              <SportCard className="p-5 bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/80 relative">
                <div className="absolute top-2 right-3 text-[10px] font-mono tracking-widest text-red-500/30 font-bold uppercase select-none">Player B (Opponent)</div>

                <h4 className="text-sm font-black text-white mb-4 flex items-center gap-2 uppercase tracking-wide">
                  <span className="p-1 bg-red-500/15 text-red-400 border border-red-500/20 rounded">
                    <Users className="w-4 h-4 shrink-0" />
                  </span>
                  對手的特徵與球風類型
                </h4>

                <div className="space-y-4">
                  {/* Style */}
                  <div>
                    <label className="text-[10px] font-black font-mono tracking-widest text-slate-400 uppercase block mb-1.5">對手的核心打法體型組合：</label>
                    <select
                      value={oppStyle}
                      onChange={(e) => setOppStyle(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-slate-700"
                    >
                      {PRESET_TACTICS_OPPONENTS.map((opp) => (
                        <option key={opp.value} value={opp.value}>
                          {opp.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Handedness */}
                  <div>
                    <label className="text-[10px] font-black font-mono tracking-widest text-slate-400 uppercase block mb-1.5">持拍習慣：</label>
                    <div className="grid grid-cols-2 gap-2">
                      {["Right", "Left"].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setOppHanded(h)}
                          className={`py-2 rounded-lg font-bold text-xs cursor-pointer border ${
                            oppHanded === h
                              ? "bg-red-950/20 border-red-500/50 text-red-400"
                              : "bg-slate-950/40 border-slate-850 text-slate-400 hover:border-slate-800"
                          }`}
                        >
                          {h === "Right" ? "右手持拍" : "左手持拍"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Stature (Opponent stature auto-binds to playstyle details but we can show static tip) */}
                  <div className="bg-slate-950/40 p-3 rounded-lg text-[11px] text-slate-500 flex items-start gap-2 border border-slate-850">
                    <span>💡 分析師提示：對手若為左撇子 (Left-handed)，其出球路線和正/反手側位置與常規選手相反，接發球和網前鬥球時需格外小心大斜線變線，避免落入對方正手區。</span>
                  </div>
                </div>
              </SportCard>
            </div>

            {/* Custom Dilemma Section */}
            <SportCard className="p-5 bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/80 relative">
              <div className="absolute top-2 right-3 text-[10px] font-mono tracking-widest text-amber-500/30 font-bold uppercase select-none">Priority Solver</div>
              
              <h4 className="text-sm font-black text-white mb-2 flex items-center gap-2 uppercase tracking-wide">
                <span className="p-1 bg-amber-500/15 text-amber-500 border border-amber-500/20 rounded">
                  <Activity className="w-4 h-4 shrink-0" />
                </span>
                自訂特定實戰困局 / 痛點（選填 / 高度推薦）
              </h4>
              <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">
                若您在面對此類對手時有遭遭遇任何特定「被打爆的路線、常失分的球路、或防守困惑」，請於下方填寫。AI 分析師將會把您所描述的困局列為<span className="text-amber-400 font-bold">「最高優先級解決方針」</span>，為您進行專屬的力學與套路拆解。
              </p>
              <textarea
                rows={3}
                maxLength={MAX_FREE_TEXT}
                value={customDilemma}
                onChange={(e) => setCustomDilemma(e.target.value)}
                placeholder="例如：對手很喜歡用反手推我底線大斜線，我總是轉身不及被動起高球被殺；或者當多拍拉吊時，我很常被對手突襲劈殺對角線得分..."
                className="w-full bg-slate-950 border border-slate-850 rounded-lg p-3 text-xs text-white focus:outline-none focus:border-amber-500/50"
              />
              <div className="mt-2">
                <VoiceInputButton setValue={setCustomDilemma} disabled={tacticsLoading} />
              </div>
            </SportCard>

            {/* Execution Trigger button */}
            <div className="flex justify-center pt-2">
              <SportButton onClick={handleTacticsAnalysis} disabled={tacticsLoading} variant="accent" className="w-full max-w-sm px-8">
                <Swords className="w-4 h-4 shrink-0" />
                推演並生成個人化克制戰術報告
              </SportButton>
            </div>

            {/* Analysis report outputs wrapper */}
            <div id="tactics-result-wrapper">
              <AnimatePresence mode="wait">
                {tacticsLoading && <BadmintonLoader message="正在推演對打多拍步法線路，設計最佳球路落點..." startedAt={tacticsStartedAt} />}
                {tacticsError && <ErrorBanner message={tacticsError} onRetry={handleTacticsAnalysis} />}

                {tacticsResult && !tacticsLoading && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="bg-slate-950/80 border-2 border-lime-500/20 rounded-2xl p-6 md:p-8 space-y-6 shadow-2xl relative"
                  >
                    <div className="flex items-center gap-3 border-b border-slate-800/80 pb-4">
                      <div className="p-2 bg-gradient-to-br from-[#2563EB]/20 to-teal-500/20 border border-[#2563EB]/30 text-lime-400 rounded-lg shrink-0">
                        <ArrowRightLeft className="w-5 h-5 font-bold" />
                      </div>
                      <div>
                        <h4 className="text-md md:text-lg font-black text-white">對局局勢克制戰略大揭密</h4>
                        <p className="text-xs text-lime-400">專屬臨場教練戰術板指南 (Match Tactics Blueprint)</p>
                      </div>
                    </div>

                    <MarkdownRenderer content={tacticsResult} />

                    <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                      <span>Source: Tactics Knowledge Base</span>
                      <span>1v1 Tactical Setup Complete</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* SUB TAB B: Action error correction Q&A */}
        {activeSubTab === "qna" && (
          <motion.div
            key="qna-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Category horizontal selection cards */}
            <div>
              <span className="text-xs font-black text-slate-400 uppercase tracking-widest block mb-3">
                步驟 1: 點擊選擇遇到瓶頸的羽球技術板塊
              </span>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {SKILL_CATEGORIES.map((cat, i) => (
                  <motion.div
                    key={cat.id}
                    onClick={() => {
                      setActiveCategoryIndex(i);
                      restartQna();
                    }}
                    whileHover={{ scale: 1.01 }}
                    className={`cursor-pointer p-4 rounded-xl border flex flex-col justify-between text-left h-full transition-all ${
                      activeCategoryIndex === i
                        ? "bg-lime-950/20 border-lime-500 text-white"
                        : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/60"
                    }`}
                  >
                    <div>
                      <span className="text-3xl block mb-2">{cat.icon}</span>
                      <h4 className="text-xs md:text-sm font-black block">{cat.name}</h4>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-2 line-clamp-2 leading-relaxed">{cat.description}</p>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Selected category forms */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">
              <div className="md:col-span-5 space-y-4">
                <SportCard className="p-5 bg-slate-950 border border-slate-800">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-3">
                    步驟 2: 選擇常見或填寫自訂的技術困局
                  </h4>

                  <span className="text-[10px] font-bold text-slate-500 block mb-2">💡 常見瓶頸快速套入：</span>
                  <div className="space-y-1.5 mb-4">
                    {selectedCategory.struggles.map((strText) => (
                      <button
                        key={strText}
                        type="button"
                        onClick={() => setCustomStruggle(strText)}
                        className="w-full text-left p-2.5 rounded-lg bg-slate-900 hover:bg-slate-850 border border-slate-850 hover:border-slate-750 text-[11px] text-slate-300 transition-all block leading-tight truncate-multiline"
                      >
                        {strText}
                      </button>
                    ))}
                  </div>

                  {/* Manual entry text area */}
                  <div className="space-y-2 border-t border-slate-850 pt-3">
                    <label className="text-[11px] font-bold text-slate-400 block">或是填寫細緻的肢體動作困難：</label>
                    <textarea
                      rows={3}
                      maxLength={MAX_FREE_TEXT}
                      value={customStruggle}
                      onChange={(e) => setCustomStruggle(e.target.value)}
                      placeholder="例如：我打高遠球感覺球都是飛到中場而已，然後殺球的時候，拍頭好像沒辦法完全扣擊向下..."
                      className="w-full bg-slate-950 border border-slate-850 rounded-lg p-3 text-xs text-white focus:outline-none focus:border-lime-500/50"
                    />
                    {/* Keyed so that changing category also stops listening */}
                    <VoiceInputButton key={selectedCategory.id} setValue={setCustomStruggle} disabled={qna.loading} />
                  </div>

                  <div className="mt-4">
                    <SportButton
                      onClick={() => handleQnaAnalysis(customStruggle)}
                      disabled={qna.loading || !customStruggle.trim()}
                      className="w-full text-xs"
                    >
                      <ShieldCheck className="w-4 h-4" /> 技術診斷與矯正
                    </SportButton>
                  </div>
                </SportCard>
              </div>

              {/* Gemini technical Q&A response output wrapper */}
              <div id="qna-result-wrapper" className="md:col-span-7">
                <AnimatePresence mode="wait">
                  {qna.loading && <BadmintonLoader message="正在分析技術困局並生成技術診斷報告..." startedAt={qna.startedAt} />}
                  {qna.error && <ErrorBanner message={qna.error} onRetry={() => handleQnaAnalysis(customStruggle)} />}

                  {qna.thread && !qna.loading && (
                    <motion.div
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className="bg-slate-900 border border-lime-500/20 rounded-2xl p-6 space-y-5 shadow-2xl h-full flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-3 border-b border-slate-800 pb-3 mb-4">
                          <span className="text-3xl p-1.5 bg-lime-950/30 border border-lime-800/40 rounded-xl">🏸</span>
                          <div>
                            <h4 className="text-xs md:text-sm font-black text-white">國家隊教練門診處方箋</h4>
                            <p className="text-[10px] text-lime-400">「{qna.thread.category}」專屬骨骼肌力與技術修正指南</p>
                          </div>
                        </div>

                        <MarkdownRenderer content={qna.thread.turns[0].answer} />
                      </div>

                      <div className="pt-4 border-t border-slate-800 text-[10px] text-slate-500 flex items-center gap-2">
                        <span>💡 回球提醒：改正姿勢的第一周要放慢揮拍速度（使用1/3力量），建立核心動態路徑後再全力發力。</span>
                      </div>

                      <QnaFollowUp qna={qna} onRestart={restartQna} />
                    </motion.div>
                  )}

                  {!qna.thread && !qna.loading && (
                    <div className="h-full border border-dashed border-slate-800 rounded-2xl flex flex-col items-center justify-center py-16 px-4 text-center">
                      <HelpCircle className="w-12 h-12 text-slate-700 mb-2 animate-pulse" />
                      <h4 className="text-xs md:text-sm font-bold text-slate-400">尚未填寫與問診</h4>
                      <p className="text-[10px] text-slate-500 mt-1 max-w-xs">填寫左側您的姿勢難題並點擊動作診斷，教練大補帖將立刻在此呈現專屬矯正力學解析。</p>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
