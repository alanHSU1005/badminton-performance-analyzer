/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Shield, Sparkles, Activity, Award, CheckCircle, Info, Dumbbell } from "lucide-react";
import { SportCard, SportButton, SectionHeader, BadmintonLoader, ErrorBanner, MarkdownRenderer } from "./UiComponents.js";

const STYLES = [
  { id: "Attacking", label: "進攻型打法 (Attacking)", desc: "尋求一拍重扣打擊，強力下壓與抽殺", icon: "💥" },
  { id: "Defensive", label: "防守型打法 (Defensive)", desc: "接殺擋網、注重極敏揮速與防禦彈性", icon: "🛡️" },
  { id: "Balanced", label: "均衡控球型 (Balanced)", desc: "拉吊結合，攻其不備，戰術球路變換", icon: "🎯" },
];

const STRENGTHS = [
  { id: "gym", label: "健身鋼鐵流 (重度健身，手腕/手臂力量強勁)", desc: "可以駕馭重球拍與硬中桿，發力順手", icon: "💪" },
  { id: "regular", label: "常態規律運動者 (有其他常態球類或有氧習慣)", desc: "適合一般適中參數規格", icon: "🏃‍♂️" },
  { id: "beginner_low", label: "輕度運動/鮮少健身 (手臂與腕部力量適中)", desc: "適合輕量型、易發力、不傷手的特配", icon: "🎈" },
];

const EXPERIENCES = [
  { id: "new", label: "新手上路 (球齡小於1年 / 發力特點尚未定型)", desc: "高甜區、大容錯、推薦軟彈中桿" },
  { id: "mid", label: "中階愛好者 (球齡 1-3年 / 動作姿勢大致成型)", desc: "需要平衡點回饋與落點修正" },
  { id: "pro", label: "資深球友/職業高手 (球齡大於3年 / 追求細緻控制)", desc: "高抗扭、極度注重直接手感與落點定位" },
];

const GAME_TYPES = [
  { id: "Singles", label: "單打 (Singles)", desc: "注重全場控死角、大範圍跑動防禦、單次突擊重殺", icon: "👤" },
  { id: "Doubles", label: "雙打 (Doubles)", desc: "追求極速平抽擋、中前場快速接發搶網、連貫敏捷控球", icon: "👥" },
  { id: "Both", label: "單雙兼修 (Both)", desc: "既需要單打持久戰的拉吊落準，也想保留雙打的高速突擊反應", icon: "⚔️" },
];

export default function RacketAdvisor() {
  const [style, setStyle] = useState<"Attacking" | "Defensive" | "Balanced">("Balanced");
  const [strength, setStrength] = useState("regular");
  const [experience, setExperience] = useState("mid");
  const [gameType, setGameType] = useState<"Singles" | "Doubles" | "Both">("Doubles");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Client-side quick summary calculation to display reactive widgets instantly on form change
  const getQuickSpecEstimation = () => {
    let weight = "4U (80-84g)";
    let balance = "平衡型 Even Balance (285-295mm)";
    let stiffness = "適中 Medium";
    let tension = "23 - 25 磅 (lbs)";

    if (style === "Attacking") {
      weight = (strength === "gym" && gameType !== "Doubles") ? "3U (85-89g)" : "4U (80-84g)";
      balance = "頭重型 Head Heavy (>295mm)";
      stiffness = strength === "gym" ? "偏硬 Stiff" : "適中 Medium";
    } else if (style === "Defensive") {
      weight = (strength === "beginner_low" || gameType === "Doubles") ? "5U (75-79g)" : "4U (80-84g)";
      balance = "頭輕型 Head Light (<285mm)";
      stiffness = "適中偏軟 Flexible";
    }

    if (gameType === "Doubles") {
      if (style === "Balanced") {
        balance = "微頭輕型 Spd Light (280-288mm)";
      }
    }

    if (strength === "gym" && experience === "pro") {
      tension = "26 - 28 磅 (lbs)";
    } else if (strength === "beginner_low") {
      // 為了兼顧手部關節保護與預防高爾夫球肘（原傷病選項融合），針對輕度力量者，提供更安全的低磅、柔韌中桿之避震緩衝配置
      tension = experience === "new" ? "20 - 22 磅 (lbs)" : "21 - 23 磅 (lbs)";
      stiffness = "柔韌 Flexible";
    } else if (experience === "new") {
      tension = "21 - 23 磅 (lbs)";
    }

    return { weight, balance, stiffness, tension };
  };

  const quickSpecs = getQuickSpecEstimation();

  const handleRecommendation = async () => {
    setLoading(true);
    setResult(null);
    setError(null);

    const activeStrengthText = STRENGTHS.find(s => s.id === strength)?.label || strength;
    const activeExperienceText = EXPERIENCES.find(e => e.id === experience)?.label || experience;
    const activeGameTypeText = GAME_TYPES.find(g => g.id === gameType)?.label || gameType;

    try {
      const response = await fetch("/api/gemini/analyze-racket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          style,
          strength: activeStrengthText,
          experience: activeExperienceText,
          gameType: activeGameTypeText,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "連線 Gemini 發生錯誤");
      }
      setResult(data.result);

      // Scroll to view result securely
      setTimeout(() => {
        const el = document.getElementById("racket-advisor-result");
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
        title="如何選擇您的第一隻羽球拍"
        subtitle="專為業餘與進攻型玩家打造。融合手柄與中桿的動力學、人體工學及材料力學常規，提供全方位個性化專屬規格配置。"
        icon={<Shield className="w-5 h-5" />}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Side Questionnaire */}
        <div className="lg:col-span-7 space-y-6">
          <SportCard className="p-6 space-y-6 bg-slate-900/60 border border-slate-800">
            <h3 className="text-md font-extrabold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <Dumbbell className="w-4 h-4 text-lime-400" /> 球拍推薦診斷問卷
            </h3>

            {/* Q1: Style */}
            <div className="space-y-3">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest block">
                Q1: 您期望的打法傾向 / 戰術球路定位？
              </label>
              <div className="space-y-2">
                {STYLES.map((s) => (
                  <label
                    key={s.id}
                    onClick={() => setStyle(s.id as any)}
                    className={`flex items-center gap-4 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      style === s.id
                        ? "bg-lime-950/20 border-lime-500 text-lime-100"
                        : "bg-slate-950/40 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="playingStyle"
                      value={s.id}
                      checked={style === s.id}
                      onChange={() => {}}
                      className="sr-only"
                    />
                    <span className="text-2xl shrink-0">{s.icon}</span>
                    <div>
                      <span className="text-sm font-bold block">{s.label}</span>
                      <span className="text-xs text-slate-400 mt-0.5 block">{s.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Q2: Strength */}
            <div className="space-y-3">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest block">
                Q2: 您的手部肌肉素質或手臂爆發力與傷病史？
              </label>
              <div className="space-y-2">
                {STRENGTHS.map((st) => (
                  <label
                    key={st.id}
                    onClick={() => setStrength(st.id)}
                    className={`flex items-center gap-3.5 p-3 rounded-xl border cursor-pointer transition-all ${
                      strength === st.id
                        ? "bg-lime-950/20 border-lime-500 text-lime-100"
                        : "bg-slate-950/40 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="armStrength"
                      value={st.id}
                      checked={strength === st.id}
                      onChange={() => {}}
                      className="sr-only"
                    />
                    <span className="text-xl shrink-0">{st.icon}</span>
                    <div>
                      <span className="text-xs md:text-sm font-bold block">{st.label}</span>
                      <span className="text-[11px] text-slate-400 mt-0.5 block">{st.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Q3: Experience */}
            <div className="space-y-3">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest block">
                Q3: 您至今的球戲年資與實戰經驗？
              </label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {EXPERIENCES.map((ex) => (
                  <label
                    key={ex.id}
                    onClick={() => setExperience(ex.id)}
                    className={`p-3 rounded-xl border cursor-pointer text-center flex flex-col justify-between transition-all ${
                      experience === ex.id
                        ? "bg-lime-950/20 border-lime-500 text-lime-100"
                        : "bg-slate-950/40 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="experienceYears"
                      value={ex.id}
                      checked={experience === ex.id}
                      onChange={() => {}}
                      className="sr-only"
                    />
                    <div>
                      <span className="text-xs font-black block">{ex.label}</span>
                      <span className="text-[10px] text-slate-400 mt-2 block leading-relaxed">{ex.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Q4: Game Type (Singles vs Doubles) */}
            <div className="space-y-3">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest block">
                Q4: 您平時更傾向、或更常打單打還是雙打？
              </label>
              <div className="space-y-2">
                {GAME_TYPES.map((g) => (
                  <label
                    key={g.id}
                    onClick={() => setGameType(g.id as any)}
                    className={`flex items-center gap-3.5 p-3 rounded-xl border cursor-pointer transition-all ${
                      gameType === g.id
                        ? "bg-lime-950/20 border-lime-500 text-lime-100"
                        : "bg-slate-950/40 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="gameTypeSelection"
                      value={g.id}
                      checked={gameType === g.id}
                      onChange={() => {}}
                      className="sr-only"
                    />
                    <span className="text-xl shrink-0">{g.icon}</span>
                    <div>
                      <span className="text-xs md:text-sm font-bold block">{g.label}</span>
                      <span className="text-[11px] text-slate-400 mt-0.5 block">{g.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/85">
              <SportButton onClick={handleRecommendation} disabled={loading} className="w-full">
                <Sparkles className="w-4 h-4 shrink-0 animate-pulse" />
                獲取 Gemini 深度力學裝備配置報告
              </SportButton>
            </div>
          </SportCard>
        </div>

        {/* Right Side Adaptive estimate Widgets */}
        <div className="lg:col-span-5 space-y-6">
          <SportCard className="p-6 bg-slate-950 border border-slate-800 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-lime-500/5 rounded-full blur-2xl" />
            
            <h4 className="text-xs font-black text-lime-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 shrink-0" /> 即時估計核心參數 (Estimated Specs)
            </h4>

            {/* Reactive Parameters widgets */}
            <div className="space-y-4">
              <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800/80">
                <span className="text-[10px] uppercase font-mono tracking-widest text-slate-400 block mb-1">球拍重量等級 (Weight)</span>
                <span className="text-md font-extrabold text-white">{quickSpecs.weight}</span>
                <p className="text-[11px] text-slate-500 mt-1">U數值越低拍重越高，擊球慣性與負擔隨之增加</p>
              </div>

              <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800/80">
                <span className="text-[10px] uppercase font-mono tracking-widest text-slate-400 block mb-1">中桿偏好度 (Stiffness)</span>
                <span className="text-md font-extrabold text-white">{quickSpecs.stiffness}</span>
                <p className="text-[11px] text-slate-500 mt-1">硬中桿發力集中，軟中桿好發力好拉高遠球</p>
              </div>

              <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800/80">
                <span className="text-[10px] uppercase font-mono tracking-widest text-slate-400 block mb-1">物理平衡分配 (Balance)</span>
                <span className="text-md font-extrabold text-white">{quickSpecs.balance}</span>
                <p className="text-[11px] text-slate-500 mt-1">頭重提供進攻慣量協助，頭輕反應極快防守首選</p>
              </div>

              <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800/80">
                <span className="text-[10px] uppercase font-mono tracking-widest text-slate-400 block mb-1">羽球拍線張力磅數 (Tension)</span>
                <span className="text-md font-extrabold text-lime-400 font-mono">{quickSpecs.tension}</span>
                <p className="text-[11px] text-slate-500 mt-1">磅數越高控球精準但甜區極小，新手高磅易拉傷</p>
              </div>
            </div>

            <div className="mt-4 p-3 bg-slate-900 rounded-lg text-slate-400 text-xs flex items-start gap-2 border border-slate-800">
              <Info className="w-4 h-4 text-lime-400 shrink-0 mt-0.5" />
              <span>上述為基於力學與配重的即時估算，強烈建議點擊「獲取配備報告」來閱讀 Gemini 更精確的骨骼肌動學。</span>
            </div>
          </SportCard>
        </div>
      </div>

      {/* Racket RAG result container */}
      <div id="racket-advisor-result">
        <AnimatePresence mode="wait">
          {loading && <BadmintonLoader message="正在分析問卷內容並搜尋最佳球拍參數..." />}
          {error && <ErrorBanner message={error} onRetry={handleRecommendation} />}

          {result && !loading && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="bg-slate-900 border border-lime-500/20 rounded-2xl p-6 md:p-8 space-y-6 shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-lime-500/5 rounded-full blur-2xl" />
              
              <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                <div className="p-2.5 bg-lime-500/10 text-lime-400 border border-lime-400/30 rounded-xl shrink-0">
                  <Award className="w-5 h-5 font-bold" />
                </div>
                <div>
                  <h4 className="text-md md:text-lg font-black text-white">智慧球拍推薦報告 (Badminton Racket RAG Diagnosis)</h4>
                  <p className="text-xs text-lime-400">基於人體工學與球場力學之完美裝備配置</p>
                </div>
              </div>

              <div className="p-1 md:p-2">
                <MarkdownRenderer content={result} />
              </div>

              <div className="pt-4 border-t border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-lime-400" />
                  <span>報告已納入羽手物理形變與磅數平衡公式。</span>
                </div>
                <span className="font-mono text-[10px]">Gemini-3.5-Flash Generative Intelligence Report</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
