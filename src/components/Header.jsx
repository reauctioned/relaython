import React from 'react';
import {
  Cpu,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  Palette,
  Sliders,
  Zap,
} from 'lucide-react';
import { TONE_PRESETS } from '../data/mockData';

export default function Header({
  activeTone,
  onToneChange,
  textTokensUsed,
  textTokensCap,
  videoCreditsRemaining,
  videoCreditsCap,
  onOpenBrandVault,
}) {
  const tokenPercent = Math.min(100, Math.round((textTokensUsed / textTokensCap) * 100));
  const videoUsedPercent = Math.min(
    100,
    Math.round(((videoCreditsCap - videoCreditsRemaining) / videoCreditsCap) * 100)
  );
  const isBudgetAlert = tokenPercent >= 80 || videoCreditsRemaining <= 25;

  return (
    <header className="sticky top-0 z-40 border-b border-[#1E293B] bg-[#0B0F17]/90 backdrop-blur-xl">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col gap-3">
        {/* Top Row: Brand Identity + Token Harness + Brand Vault */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.2)]">
              <Cpu className="w-5 h-5 text-[#10B981]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-white">
                  TECHNERGY <span className="text-[#10B981]">ENGINE</span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/30">
                  <ShieldCheck className="w-3 h-3" />
                  Brand-Safe Harness
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                We Don’t Just Build Brands. We Build Growth Engines.
              </p>
            </div>
          </div>

          {/* Live Token Harness Header */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-4 px-3.5 py-2 rounded-xl bg-[#0F172A]/90 border border-[#1E293B]">
              {/* Text Tokens Progress */}
              <div className="w-36 sm:w-44">
                <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                  <span className="text-slate-400">TEXT TOKENS</span>
                  <span className={tokenPercent >= 80 ? 'text-amber-400 font-semibold' : 'text-emerald-400'}>
                    {(textTokensUsed / 1000).toFixed(1)}k / {textTokensCap / 1000}k
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      tokenPercent >= 80 ? 'bg-amber-400' : 'bg-[#10B981]'
                    }`}
                    style={{ width: `${tokenPercent}%` }}
                  />
                </div>
              </div>

              <div className="h-7 w-px bg-[#1E293B]" />

              {/* Video Render Credits Progress */}
              <div className="w-36 sm:w-44">
                <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                  <span className="text-slate-400">VIDEO CREDITS</span>
                  <span className={videoCreditsRemaining <= 25 ? 'text-amber-400 font-semibold' : 'text-emerald-400'}>
                    {videoCreditsRemaining} left
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      videoCreditsRemaining <= 25 ? 'bg-amber-400' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${100 - videoUsedPercent}%` }}
                  />
                </div>
              </div>

              {isBudgetAlert && (
                <div className="hidden md:flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-mono">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>CAP ALERT</span>
                </div>
              )}
            </div>

            <button
              onClick={onOpenBrandVault}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 border border-[#1E293B] hover:border-[#10B981]/50 text-xs font-semibold text-slate-100 transition-all"
            >
              <Palette className="w-4 h-4 text-[#10B981]" />
              <span>Brand Vault</span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Tone Matrix Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1E293B]/70">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Sliders className="w-3.5 h-3.5 text-[#10B981]" />
            <span className="font-mono uppercase text-[11px] tracking-wider text-slate-300">
              Tone Matrix:
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TONE_PRESETS.map((tone) => {
              const isSelected = activeTone === tone.id;
              return (
                <button
                  key={tone.id}
                  onClick={() => onToneChange(tone.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#10B981] text-[#0B0F17] font-semibold shadow-[0_0_16px_rgba(16,185,129,0.35)]'
                      : 'bg-[#0F172A]/80 text-slate-300 border border-[#1E293B] hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {isSelected && <Zap className="w-3 h-3" />}
                  <span>{tone.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
            <span>
              Cadence:{' '}
              <span className="text-slate-200">
                {TONE_PRESETS.find((t) => t.id === activeTone)?.cadence}
              </span>
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
