import React, { useState } from 'react';
import {
  Radar,
  TrendingUp,
  Sparkles,
  ArrowRight,
  Flame,
  Send,
} from 'lucide-react';
import { TREND_TAGS } from '../data/mockData';

export default function TrendRadar({ activeTone, onApplyBlendToHarness }) {
  const [selectedTrend, setSelectedTrend] = useState(TREND_TAGS[0]);
  const [blendedCampaign, setBlendedCampaign] = useState(null);
  const [isBlending, setIsBlending] = useState(false);

  const handleAutoBlend = () => {
    setIsBlending(true);
    setTimeout(() => {
      setBlendedCampaign({
        trend: selectedTrend.tag,
        title: selectedTrend.blendTitle,
        angle: selectedTrend.blendAngle,
        hook: selectedTrend.blendHook,
        tone: activeTone,
        estimatedLift: '+3.8x organic reach',
      });
      setIsBlending(false);
    }, 550);
  };

  return (
    <section id="section-02" className="space-y-4">
      {/* Numbered Section Anchor */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
            02
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              Real-Time Trend Discovery Radar
            </h2>
            <p className="text-xs text-slate-400">
              Live viral signal cloud fused with Technergy brand architecture.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/25 px-3 py-1.5 rounded-full">
          <span className="w-2 h-2 rounded-full bg-[#10B981] animate-ping" />
          <span>STREAMING LIVE SIGNALS</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Tag Cloud */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Radar className="w-4 h-4 text-[#10B981]" />
              <span>High-Velocity Viral Topics</span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Click a signal to inspect
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {TREND_TAGS.map((item) => {
              const isSelected = selectedTrend.id === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setSelectedTrend(item);
                    setBlendedCampaign(null);
                  }}
                  className={`group px-4 py-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                    isSelected
                      ? 'bg-[#10B981]/15 border-[#10B981] text-white shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                      : 'bg-[#0B0F17]/80 border-[#1E293B] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <Flame
                    className={`w-3.5 h-3.5 ${
                      isSelected ? 'text-[#10B981]' : 'text-amber-400'
                    }`}
                  />
                  <span className="text-xs font-bold">[{item.tag}]</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                    {item.velocity}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Trend Telemetry */}
          <div className="p-4 rounded-xl bg-[#0B0F17] border border-[#1E293B] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase text-[#10B981]">
                  {selectedTrend.category}
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-[10px] font-mono text-slate-400">
                  {selectedTrend.volume}
                </span>
              </div>
              <p className="text-xs text-slate-200 font-medium">
                Selected Signal: <span className="text-white font-bold">{selectedTrend.tag}</span>
              </p>
            </div>

            <button
              onClick={handleAutoBlend}
              disabled={isBlending}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0B0F17] text-xs font-bold transition-all disabled:opacity-60"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isBlending ? 'animate-spin' : ''}`} />
              <span>{isBlending ? 'Synthesizing Blend...' : 'Auto-Blend Campaign'}</span>
            </button>
          </div>
        </div>

        {/* Auto-Blend Output Card */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#10B981]" />
                Trend × Technergy Synthesis
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#0B0F17] border border-[#1E293B] text-slate-400">
                Tone: {activeTone}
              </span>
            </div>

            {blendedCampaign ? (
              <div className="space-y-3 p-4 rounded-xl bg-[#0B0F17] border border-[#10B981]/40">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-[#10B981] uppercase">
                    Blended Blueprint Ready
                  </span>
                  <span className="text-[10px] font-mono text-emerald-300">
                    {blendedCampaign.estimatedLift}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{blendedCampaign.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {blendedCampaign.angle}
                </p>
                <div className="p-2.5 rounded-lg bg-[#0F172A] border border-[#1E293B] text-[11px] font-mono text-emerald-200">
                  "{blendedCampaign.hook}"
                </div>
              </div>
            ) : (
              <div className="h-40 rounded-xl border border-dashed border-[#1E293B] flex flex-col items-center justify-center text-center p-4 gap-2">
                <Sparkles className="w-5 h-5 text-slate-500" />
                <p className="text-xs text-slate-400 max-w-xs">
                  Select a trend tag and click <strong className="text-slate-200">Auto-Blend Campaign</strong> to fuse viral aesthetics with Technergy’s brand-safe architecture.
                </p>
              </div>
            )}
          </div>

          {blendedCampaign && (
            <button
              onClick={() => onApplyBlendToHarness(blendedCampaign)}
              className="w-full py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#10B981] text-[#10B981] hover:text-[#0B0F17] border border-[#10B981]/40 text-xs font-bold flex items-center justify-center gap-2 transition-all"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Push Blueprint to Media Harness</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
