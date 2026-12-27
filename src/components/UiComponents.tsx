/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { motion } from "motion/react";
import { Activity, Star, RefreshCw, AlertTriangle, HelpCircle } from "lucide-react";

// Robust regex-based Markdown Viewer with sporty styling to ensure pristine typography layout without raw text dumping
export function MarkdownRenderer({ content }: { content: string }) {
  if (!content) return null;

  const lines = content.split("\n");
  
  interface Block {
    type: "code" | "paragraph" | "header" | "bullet" | "number" | "space";
    text?: string;
    content?: string;
    level?: number;
    number?: string;
  }

  const parsedBlocks: Block[] = [];
  let inCodeBlock = false;
  let codeBlockLines: string[] = [];
  let codeLanguage = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      if (inCodeBlock) {
        parsedBlocks.push({
          type: "code",
          content: codeBlockLines.join("\n"),
          text: codeLanguage,
        });
        codeBlockLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
        codeLanguage = trimmed.replace(/^```/, "").trim();
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockLines.push(line);
      continue;
    }

    if (trimmed.startsWith("###")) {
      parsedBlocks.push({
        type: "header",
        level: 3,
        text: trimmed.replace(/^###\s*/, ""),
      });
    } else if (trimmed.startsWith("##")) {
      parsedBlocks.push({
        type: "header",
        level: 2,
        text: trimmed.replace(/^##\s*/, ""),
      });
    } else if (trimmed.startsWith("#")) {
      parsedBlocks.push({
        type: "header",
        level: 1,
        text: trimmed.replace(/^#\s*/, ""),
      });
    } else if (trimmed.startsWith("*") || trimmed.startsWith("-")) {
      parsedBlocks.push({
        type: "bullet",
        text: trimmed.replace(/^[\*\-]\s*/, ""),
      });
    } else {
      const numMatch = trimmed.match(/^(\d+)\.\s*(.*)/);
      if (numMatch) {
        parsedBlocks.push({
          type: "number",
          number: numMatch[1],
          text: numMatch[2],
        });
      } else if (!trimmed) {
        parsedBlocks.push({
          type: "space",
        });
      } else {
        parsedBlocks.push({
          type: "paragraph",
          text: line,
        });
      }
    }
  }

  if (inCodeBlock && codeBlockLines.length > 0) {
    parsedBlocks.push({
      type: "code",
      content: codeBlockLines.join("\n"),
      text: codeLanguage,
    });
  }

  return (
    <div className="space-y-4 text-slate-200 leading-relaxed font-sans text-sm md:text-base">
      {parsedBlocks.map((block, index) => {
        switch (block.type) {
          case "header": {
            if (block.level === 3) {
              return (
                <h4 key={index} className="text-base md:text-lg font-bold text-lime-400 mt-5 mb-2 flex items-center gap-2 border-b border-slate-800 pb-1">
                  <Activity className="w-4 h-4 text-lime-400 shrink-0" />
                  {parseInlineMarkdown(block.text || "")}
                </h4>
              );
            }
            if (block.level === 2) {
              return (
                <h3 key={index} className="text-lg md:text-xl font-extrabold text-white mt-6 mb-3 flex items-center gap-2 border-l-4 border-lime-400 pl-3">
                  {parseInlineMarkdown(block.text || "")}
                </h3>
              );
            }
            return (
              <h2 key={index} className="text-xl md:text-2xl font-black text-lime-300 mt-8 mb-4 tracking-tight border-b-2 border-lime-500 pb-2">
                {parseInlineMarkdown(block.text || "")}
              </h2>
            );
          }

          case "bullet": {
            return (
              <div key={index} className="flex items-start gap-2.5 my-1 pl-4">
                <span className="text-lime-400 font-bold shrink-0 mt-1.5 text-xs font-sans">●</span>
                <div className="text-slate-200 text-sm md:text-base">{parseInlineMarkdown(block.text || "")}</div>
              </div>
            );
          }

          case "number": {
            return (
              <div key={index} className="flex items-start gap-3 my-2 pl-2">
                <span className="flex items-center justify-center bg-slate-800 text-lime-400 font-bold rounded-md px-1.5 py-0.5 text-xs border border-slate-700 shrink-0 mt-0.5 min-w-[22px]">
                  {block.number}
                </span>
                <div className="text-slate-100 font-sans text-sm md:text-base">{parseInlineMarkdown(block.text || "")}</div>
              </div>
            );
          }

          case "code": {
            const rawContent = block.content || "";
            const isCourtMap = rawContent.includes("對手") || rawContent.includes("持拍") || rawContent.includes("底線") || rawContent.includes("網前") || rawContent.includes("腋下");
            
            return (
              <div key={index} className={`my-4 overflow-hidden rounded-xl border ${isCourtMap ? "border-lime-500/30 bg-slate-950/90 shadow-[0_4px_24px_rgba(132,204,22,0.1)]" : "border-slate-800 bg-slate-950"} tracking-normal`}>
                <div className={`px-4 py-2 text-xs font-mono font-bold flex items-center justify-between border-b ${isCourtMap ? "bg-lime-950/20 border-lime-500/20 text-lime-400" : "bg-slate-900 border-slate-800 text-slate-400"}`}>
                  <span className="flex items-center gap-1.5">
                    {isCourtMap ? "🏸 戰術板上之多拍路徑沙盤 (Tactics Court Map)" : "📋 數據與代碼分析區板"}
                  </span>
                  <span className="text-[10px] opacity-60 font-medium font-mono">MONOSPACE ALIGNMENT</span>
                </div>
                <div className="p-4 md:p-5 overflow-x-auto select-all">
                  <pre className="font-mono text-xs md:text-sm text-slate-300 leading-relaxed whitespace-pre font-medium" style={{ fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' }}>
                    {rawContent}
                  </pre>
                </div>
                {isCourtMap && (
                  <div className="bg-lime-950/10 px-4 py-2 border-t border-lime-500/10 text-[11px] text-lime-400/80 font-mono flex items-center justify-between">
                    <span>💡 左右交叉、持拍手與站位深度完全與您的實戰設定對齊</span>
                    <span>COURT VIEW</span>
                  </div>
                )}
              </div>
            );
          }

          case "space": {
            return <div key={index} className="h-2" />;
          }

          default: {
            return (
              <p key={index} className="text-slate-300 antialiased font-normal text-justify text-sm md:text-base">
                {parseInlineMarkdown(block.text || "")}
              </p>
            );
          }
        }
      })}
    </div>
  );
}

// Inner parser to extract strong/bold blocks dynamically
function parseInlineMarkdown(text: string): React.ReactNode[] {
  if (!text) return [];

  // Match bold patterns (**text**)
  const parts = text.split(/(\*\*.*?\*\*)/g);

  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      const cleaned = part.slice(2, -2);
      
      // Highlight stars or critical Badminton terms in distinct color
      if (cleaned.includes("安賽龍") || cleaned.includes("戴資穎") || cleaned.includes("桃田賢斗") || cleaned.includes("李宗偉") || cleaned.includes("林丹") || cleaned.includes("安洗瑩") || cleaned.includes("崑拉武特") || cleaned.includes("駱建佑")) {
        return (
          <strong key={i} className="font-extrabold text-lime-400 tracking-wide px-1 rounded bg-lime-900/10">
            {cleaned}
          </strong>
        );
      }
      return <strong key={i} className="font-bold text-white tracking-wide">{cleaned}</strong>;
    }
    
    // Fallback: simple text
    return <span key={i}>{part}</span>;
  });
}

// Premium glassmorphic background container representing modern court vibes
export function SportCard({
  children,
  className = "",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div
      id={id}
      className={`bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl shadow-xl overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}

// Interactive button with feedback and sporty color theme
export function SportButton({
  children,
  onClick,
  type = "button",
  disabled = false,
  className = "",
  variant = "primary",
  id,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  className?: string;
  variant?: "primary" | "secondary" | "accent";
  id?: string;
}) {
  const baseClasses =
    "relative flex items-center justify-center gap-2 font-bold px-6 py-3 rounded-xl transition-all duration-300 select-none overflow-hidden cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-sm md:text-base tracking-wide border";

  const variants = {
    primary:
      "bg-gradient-to-r from-lime-500 to-emerald-600 text-slate-950 font-black border-lime-400 hover:shadow-[0_0_20px_rgba(132,204,22,0.35)] active:scale-[0.98]",
    secondary:
      "bg-slate-800 hover:bg-slate-700/90 text-white border-slate-700 hover:border-slate-600 active:scale-[0.98]",
    accent:
      "bg-gradient-to-r from-blue-600 to-indigo-700 text-white border-blue-500 hover:shadow-[0_0_20px_rgba(37,99,235,0.3)] active:scale-[0.98]",
  };

  return (
    <button
      id={id}
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

// Dynamic court-themed loading state for immersive wait times
export function BadmintonLoader({ message }: { message: string }) {
  const loadingFlits = [
    "正在讀取羽球球路知識庫...",
    "分析手腕發力物理機制與中桿硬度配比...",
    "表現分析師正在推演戰略沙盤...",
    "教練團正在撰寫您的個人專屬戰術祕笈...",
    "尋找與您球風最速配之奧運金牌雙胞胎...",
    "整合拍線磅數力學傳導常數..."
  ];

  const [hintIndex, setHintIndex] = React.useState(0);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setHintIndex((prev) => (prev + 1) % loadingFlits.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center max-w-lg mx-auto">
      {/* Badminton Shuttlecock Animation loop */}
      <div className="relative w-24 h-24 mb-6 flex items-center justify-center">
        <motion.div
          animate={{
            y: [0, -35, 0],
            rotate: [0, 180, 360],
            scale: [1, 0.9, 1]
          }}
          transition={{
            duration: 1.8,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="text-5xl drop-shadow-[0_0_15px_rgba(163,230,53,0.5)] z-10"
        >
          🏸
        </motion.div>
        <div className="absolute inset-x-0 bottom-1 h-3 bg-lime-500/15 rounded-full blur-sm scale-75 animate-pulse" />
        <div className="absolute inset-0 rounded-full border-2 border-dashed border-slate-700 animate-spin" style={{ animationDuration: "10s" }} />
      </div>

      <h4 className="text-lg font-bold text-white mb-2">{message}</h4>
      <div className="flex items-center gap-2 justify-center mb-4">
        <RefreshCw className="w-4 h-4 text-lime-400 animate-spin" />
        <span className="text-xs font-mono text-slate-400 tracking-widest uppercase">Gemini-3.5-Flash Calculating</span>
      </div>

      <motion.p
        key={hintIndex}
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -5 }}
        className="text-xs md:text-sm text-lime-400 font-medium px-4 py-2 bg-lime-950/20 border border-lime-900/30 rounded-lg max-w-xs animate-pulse"
      >
        💡 {loadingFlits[hintIndex]}
      </motion.p>
    </div>
  );
}

// High contrast section title with sporty lime ribbon
export function SectionHeader({
  title,
  subtitle,
  icon,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="mb-8 border-b border-slate-800 pb-5">
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2.5 bg-gradient-to-br from-lime-500/10 to-teal-500/5 rounded-xl border border-lime-500/20 text-lime-400 shadow-inner shrink-0">
          {icon}
        </div>
        <div>
          <h2 className="text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <span className="w-1.5 h-6 bg-lime-400 rounded-full shrink-0" />
            {title}
          </h2>
          <p className="text-xs md:text-sm text-slate-400 mt-1 font-medium">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="bg-red-950/30 border border-red-800/50 rounded-2xl p-6 text-center max-w-md mx-auto my-6 shadow-lg backdrop-blur-sm">
      <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-3 animate-bounce" />
      <h3 className="text-lg font-bold text-red-200 mb-2">分析程序中斷</h3>
      <p className="text-xs md:text-sm text-red-300 leading-relaxed mb-4">{message}</p>
      {onRetry && (
        <SportButton variant="secondary" onClick={onRetry} className="mx-auto text-xs px-4 py-2">
          重新分析
        </SportButton>
      )}
    </div>
  );
}
