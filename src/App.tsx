/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Star, Shield, Swords, Menu, X, Trophy, Activity, ArrowRight } from "lucide-react";
import StarTwin from "./components/StarTwin.js";
import RacketAdvisor from "./components/RacketAdvisor.js";
import TacticalAdvisor from "./components/TacticalAdvisor.js";

type TabType = "stars" | "rackets" | "tactics";

const MISTAKES = [
  {
    title: "1. 握拍死死抓牢（死握球拍）",
    bias: "許多新手怕球拍飛走或為了想發大力，將球拍緊緊握死，這會導致手腕僵硬，無法靈活翻轉，擊球瞬間缺乏爆發力。",
    correct: "握拍應保持「放鬆但穩定」（像握菜刀或拿小鳥的力道），僅在擊球瞬間才用力緊握。"
  },
  {
    title: "2. 只用手臂揮拍發力",
    bias: "誤以為羽球是靠手臂和手腕硬甩的「上半身運動」，導致打沒幾下就手痠或肩膀痛。",
    correct: "力量來源是由下而上，依序為：腳步蹬地 → 轉腰 → 大臂帶動小臂 → 閃腕，全身協調發力才能打出輕鬆又有威力的球。"
  },
  {
    title: "3. 擊球點在身體後方",
    bias: "等球完全落到身體後方或平行時才匆忙揮拍，這會造成無法借力，回擊球軟弱無力且容易出界。",
    correct: "腳步一定要積極移動，讓擊球點保持在慣用手的前上方，才能有最佳的發力角度與下壓空間。"
  },
  {
    title: "4. 打完球後呆站在原地",
    bias: "打完一顆球後，直盯著球看，停在原地發呆，等對手回擊時才發現來不及反應。",
    correct: "揮拍擊球後，應立即利用球飛過網的時間差，快速退回或移動到場地中央的「中心位置」，準備接下一顆球。"
  },
  {
    title: "5. 輕視步法，不懂「三分手、七分腳」",
    bias: "許多新手以為羽球是用手打的，球來了只會用單腳死命往前跨，在場上盲目亂跑。",
    correct: "羽球界常說「三分手，七分腳」。手上的控球技術只占三分，高達七分都要靠腳步移動。唯有練好並步、墊步、交叉步等正確步法，搶先讓身體移動到位，擊球才會輕鬆又穩定。"
  },
  {
    title: "6. 穿一般跑鞋或平底鞋打球",
    bias: "認為穿慢跑鞋、帆布鞋或籃球鞋就可以上場打球，這極易導致「翻船」扭傷，或因避震不足引發膝蓋疼痛。",
    correct: "必須穿著專業羽球鞋，具備防側翻、優異的抓地力與緩震功能，以保護腳踝與膝蓋。"
  },
  {
    title: "7. 一進場不熱身直接打對抗賽",
    bias: "剛到球場連球都沒拉，也沒伸展，就直接上場打雙打或單打比賽。",
    correct: "上場前務必進行動態熱身，接著雙方應先在場地內進行基礎的「拉高遠球、平抽球」等動作，讓身體發熱、手感熟悉後再開始比賽。"
  },
  {
    title: "8. 盲目追求高磅數與頂級球拍",
    bias: "認為買職業選手的昂貴球拍，或是把拍線拉到超高磅數（如30磅），自己就會變強。",
    correct: "新手應選擇中桿適中、重量4U、磅數約20-24磅的拍子，較好借力且保護手臂。基本功與技術才是決定勝負的關鍵。"
  },
  {
    title: "9. 發球與接發球站姿錯誤",
    bias: "站發球區時雙腳平行站立，導致啟動速度慢；或者發球過高、姿勢不合規定。",
    correct: "接發球時，雙腳應採用「一前一後」的站姿，膝蓋微彎，重心放在前腳，這樣腳步能更直覺、快速地啟動回擊。"
  },
  {
    title: "10. 急於比賽而忽略基礎練習",
    bias: "不愛練球、不練揮拍，一門心思只想上場打對抗賽比分，導致動作定型錯誤。",
    correct: "剛入門時，應花時間做單項練習（如原地揮拍、對牆打球、固定餵球的高遠球），建立正確的肌肉記憶，進步幅度才會大。"
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>("stars");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentTipIndex, setCurrentTipIndex] = useState(0);

  const handleNextTip = () => {
    setCurrentTipIndex((prev) => (prev + 1) % MISTAKES.length);
  };

  const menuItems = [
    {
      id: "stars" as TabType,
      label: "認識羽球球星",
      subtitle: "Star Matcher",
      icon: <Star className="w-4 h-4" />,
      color: "from-lime-500/20 to-lime-600/5",
    },
    {
      id: "rackets" as TabType,
      label: "選擇第一隻球拍",
      subtitle: "Racket Advisor",
      icon: <Shield className="w-4 h-4" />,
      color: "from-emerald-500/20 to-emerald-600/5",
    },
    {
      id: "tactics" as TabType,
      label: "技術與戰術大補帖",
      subtitle: "Tactical Specialist",
      icon: <Swords className="w-4 h-4" />,
      color: "from-blue-500/20 to-blue-600/5",
    },
  ];

  const handleTabChange = (tabId: TabType) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col font-sans relative overflow-x-hidden selection:bg-lime-400 selection:text-slate-950 shuttle-pattern">
      {/* Decorative Sport court ambient graphics background */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-lime-400/5 rounded-full blur-3xl opacity-60" />
        <div className="absolute bottom-10 right-10 w-[500px] h-[500px] bg-lime-400/5 rounded-full blur-3xl opacity-50" />
      </div>

      {/* Top Header Navbar */}
      <header className="bg-slate-950 border-b border-slate-800/80 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-lime-400 flex items-center justify-center text-slate-950 shadow-[0_0_15px_rgba(190,242,100,0.3)]">
              <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"></path></svg>
            </div>
            <div>
              <h1 className="text-md md:text-lg font-extrabold tracking-tight text-white flex items-center gap-1 leading-none uppercase">
                Badminton<span className="text-lime-400 italic font-black">X</span>
              </h1>
              <p className="text-[10px] text-slate-400 font-mono font-bold tracking-widest uppercase mt-1">
                羽球知識與表現分析平台
              </p>
            </div>
          </div>

          {/* Mobile hamburger menu */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg md:hidden text-slate-300 hover:text-white transition-all cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-10 flex-col md:flex md:flex-row gap-8 w-full z-10 flex-1">
        {/* Left Drawer/Sidebar Panel (For Desktop layout) */}
        <aside className="hidden md:block w-72 shrink-0 space-y-4">
          <div className="bg-slate-900/80 backdrop-blur-md border border-slate-800 p-5 rounded-2xl space-y-4">
            <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5 mb-2">
              <Activity className="w-4 h-4 text-lime-400" /> MAIN MENU
            </h4>
            <div className="space-y-1">
              {menuItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id)}
                  className={`w-full text-left px-4 py-3.5 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                    activeTab === item.id
                      ? "sidebar-active-gradient border-l-2 bg-lime-400/5 text-lime-400 border border-slate-800 border-l-lime-400 shadow-sm"
                      : "bg-transparent border-transparent hover:bg-slate-800/40 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <span className={`p-1.5 rounded-lg transition-colors ${activeTab === item.id ? "bg-lime-400 text-slate-950" : "bg-slate-800 text-slate-400"}`}>
                    {item.icon}
                  </span>
                  <div>
                    <span className="text-xs font-black block">{item.label}</span>
                    <span className="text-[10px] font-mono font-medium text-slate-500 mt-0.5 block">{item.subtitle}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Platform Stat board */}
          <div className="bg-gradient-to-br from-lime-950/20 to-slate-950 border border-slate-800 p-5 rounded-2xl relative overflow-hidden flex flex-col min-h-[300px] justify-between">
            <div className="absolute -top-10 -right-10 w-24 h-24 bg-lime-400/5 rounded-full blur-2xl pointer-events-none" />
            <div>
              <h5 className="text-[10px] font-black font-mono tracking-widest text-lime-400 uppercase">羽球人最常踩雷的十大誤區</h5>
              
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentTipIndex}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="mt-3 space-y-2.5"
                >
                  <h6 className="text-xs font-bold text-white leading-normal">{MISTAKES[currentTipIndex].title}</h6>
                  
                  <div className="space-y-2 leading-snug">
                    <p className="text-[11px] text-rose-450 font-normal">
                      <span className="font-bold text-[9px] bg-rose-950/50 text-rose-300 px-1 py-0.5 rounded border border-rose-900/30 mr-1.5 inline-block align-middle">誤區</span>
                      <span className="align-middle text-slate-300">{MISTAKES[currentTipIndex].bias}</span>
                    </p>
                    <p className="text-[11px] text-lime-450 font-normal pt-1">
                      <span className="font-bold text-[9px] bg-lime-950/50 text-lime-300 px-1 py-0.5 rounded border border-lime-900/30 mr-1.5 inline-block align-middle">正確</span>
                      <span className="align-middle text-slate-200">{MISTAKES[currentTipIndex].correct}</span>
                    </p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
            
            <button
              onClick={handleNextTip}
              className="mt-4 pt-4 border-t border-slate-800 flex items-center justify-between w-full text-left text-[10px] text-lime-400 font-extrabold cursor-pointer group hover:text-lime-300 transition-colors"
            >
              <span className="font-mono tracking-wider">查看其他 ({currentTipIndex + 1}/10)</span>
              <div className="flex items-center gap-1">
                <span className="text-[9px] opacity-70 group-hover:opacity-100 transition-opacity">NEXT</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          </div>
        </aside>

        {/* Mobile Navigation overlay */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden border-b border-slate-800 bg-slate-950 px-4 py-4 space-y-2 overflow-hidden z-30"
            >
              {menuItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id)}
                  className={`w-full text-left p-3.5 rounded-xl border flex items-center gap-3 transition-all ${
                    activeTab === item.id
                      ? `bg-gradient-to-r ${item.color} border-lime-500 text-lime-400`
                      : "bg-slate-900 border-slate-850 text-slate-300"
                  }`}
                >
                  {item.icon}
                  <div className="text-left">
                    <span className="text-xs font-black block">{item.label}</span>
                    <span className="text-[9px] text-slate-500 block uppercase font-mono mt-0.5">{item.subtitle}</span>
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dynamic Display Board (Center/Right Panel) */}
        <main className="flex-1 min-w-0 bg-transparent">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.25 }}
            >
              {activeTab === "stars" && <StarTwin />}
              {activeTab === "rackets" && <RacketAdvisor />}
              {activeTab === "tactics" && <TacticalAdvisor />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Sport Footer */}
      <footer className="bg-slate-950 border-t border-slate-900 text-center py-6 mt-12 text-xs text-slate-500 relative z-20">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2 justify-center">
            <span className="text-lime-400 font-bold">🏸</span>
            <span className="font-semibold text-slate-400">羽球知識與表現分析平台</span>
          </div>
          <p className="font-mono text-[10px]">
             Badminton Performance RAG Suite © 2026. Powered by Gemini-3.5-Flash
          </p>
        </div>
      </footer>
    </div>
  );
}
