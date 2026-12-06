import React, { useState, useEffect } from 'react';
import {
  Wand2,
  UserCheck,
  Bot,
  CheckCircle2,
  XCircle,
  Edit3,
  ShieldCheck,
  ScanEye,
  Send,
  Sparkles,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { HYBRID_QUEUE_ITEMS } from '../data/mockData';

const CO_CREATION_STEPS = [
  'Prompt Input',
  'Raw Generation',
  'Logo & Caption Tweak',
  'Watermark Overlay',
  'Final Publish',
];

export default function OperationalModeSwitcher({
  activeMode,
  onModeChange,
  promptText,
  onPromptChange,
  captionText,
  onCaptionChange,
  watermarkEnabled,
  onToggleWatermark,
  activeTone,
  onPublish,
  onConsumeCredits,
}) {
  // Tier 1 state
  const [coStep, setCoStep] = useState(0);
  const [isRendering, setIsRendering] = useState(false);

  // Tier 2 state
  const [queue, setQueue] = useState(HYBRID_QUEUE_ITEMS);
  const [editingId, setEditingId] = useState(null);
  const [editCaption, setEditCaption] = useState('');

  // Tier 3 state
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoStage, setAutoStage] = useState(0);

  useEffect(() => {
    if (!autoRunning) return;
    if (autoStage >= 4) {
      setAutoRunning(false);
      onPublish('Autonomous AI Pipeline dispatched brand-safe asset across connected channels');
      onConsumeCredits(1800, 12);
      return;
    }
    const timer = setTimeout(() => {
      setAutoStage((s) => s + 1);
    }, 850);
    return () => clearTimeout(timer);
  }, [autoRunning, autoStage, onPublish, onConsumeCredits]);

  const handleNextCoStep = () => {
    if (coStep === 0) {
      setIsRendering(true);
      onConsumeCredits(1200, 8);
      setTimeout(() => {
        setIsRendering(false);
        setCoStep(1);
      }, 700);
      return;
    }
    if (coStep < CO_CREATION_STEPS.length - 1) {
      setCoStep((s) => s + 1);
    } else {
      onPublish('Co-Created campaign published with Technergy watermark & Brand Vault lock');
      setCoStep(0);
    }
  };

  const handleHybridAction = (id, action) => {
    const item = queue.find((q) => q.id === id);
    if (!item) return;
    if (action === 'approve') {
      onConsumeCredits(900, 10);
      onPublish(`Approved & dispatched "${item.title}" to ${item.platform}`);
    } else if (action === 'reject') {
      onPublish(`Rejected "${item.title}" — returned to prompt sandbox`, 'warning');
    }
    setQueue((prev) => prev.filter((q) => q.id !== id));
  };

  const startAutonomousLoop = () => {
    setAutoStage(0);
    setAutoRunning(true);
  };

  const currentCard = queue[0];

  return (
    <section id="section-03" className="space-y-4">
      {/* Numbered Section Anchor */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
            03
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              3-Tier Operational Mode Switcher
            </h2>
            <p className="text-xs text-slate-400">
              Switch seamlessly between human-guided crafting, Tinder-style review, and autonomous dispatch.
            </p>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="p-1 rounded-xl bg-[#0F172A] border border-[#1E293B] flex flex-wrap gap-1">
          {[
            { id: 'tier1', label: 'Tier 1: User Co-Creation', icon: Wand2 },
            { id: 'tier2', label: 'Tier 2: Hybrid Review', icon: UserCheck },
            { id: 'tier3', label: 'Tier 3: Autonomous AI', icon: Bot },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeMode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onModeChange(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  active
                    ? 'bg-[#10B981] text-[#0B0F17] shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Canvas */}
      <div className="glass-panel rounded-2xl p-6">
        {/* TIER 1: USER CO-CREATION MODE */}
        {activeMode === 'tier1' && (
          <div className="space-y-6">
            {/* Stepper */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {CO_CREATION_STEPS.map((label, idx) => {
                const done = idx < coStep;
                const current = idx === coStep;
                return (
                  <button
                    key={label}
                    onClick={() => setCoStep(idx)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      current
                        ? 'bg-[#10B981]/15 border-[#10B981] text-white'
                        : done
                        ? 'bg-[#0B0F17] border-[#10B981]/40 text-emerald-300'
                        : 'bg-[#0B0F17]/60 border-[#1E293B] text-slate-500'
                    }`}
                  >
                    <span className="font-mono text-[10px] block">STEP 0{idx + 1}</span>
                    <span className="text-xs font-semibold truncate block">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Step Body */}
            <div className="p-5 rounded-xl bg-[#0B0F17] border border-[#1E293B] space-y-4">
              {coStep === 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-200 block">
                    Campaign Prompt Input ({activeTone})
                  </label>
                  <textarea
                    rows={3}
                    value={promptText}
                    onChange={(e) => onPromptChange(e.target.value)}
                    className="w-full p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] text-xs text-white focus:border-[#10B981] focus:outline-none"
                  />
                </div>
              )}

              {coStep === 1 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#10B981]">
                      Raw AI Generation Complete
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      1080x1920 • 60fps Motion B-Roll
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Synthesized 3 motion scenes matching prompt: <span className="text-white font-medium">"{promptText}"</span>. Zero forbidden buzzwords detected.
                  </p>
                </div>
              )}

              {coStep === 2 && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-200 block">
                    Logo & Caption Tweak
                  </label>
                  <textarea
                    rows={3}
                    value={captionText}
                    onChange={(e) => onCaptionChange(e.target.value)}
                    className="w-full p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] text-xs text-white focus:border-[#10B981] focus:outline-none"
                  />
                </div>
              )}

              {coStep === 3 && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-white">Technergy Watermark Overlay</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Locks bottom-right geometric Technergy mark at 85% opacity.
                    </p>
                  </div>
                  <button
                    onClick={onToggleWatermark}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                      watermarkEnabled
                        ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    {watermarkEnabled ? 'Watermark Active' : 'Watermark Disabled'}
                  </button>
                </div>
              )}

              {coStep === 4 && (
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-white">Ready for Multi-Channel Dispatch</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Brand Vault verified (#10B981 / #0F172A). Click Publish to push live.
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#10B981]/15 text-[#10B981] font-mono text-[11px] border border-[#10B981]/30">
                    READY
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]">
                <span className="text-[11px] font-mono text-slate-400">
                  Stage {coStep + 1} of {CO_CREATION_STEPS.length}
                </span>
                <button
                  onClick={handleNextCoStep}
                  disabled={isRendering}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0B0F17] text-xs font-bold transition-all disabled:opacity-60"
                >
                  {isRendering ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5 animate-spin" />
                      <span>Rendering Raw Frames...</span>
                    </>
                  ) : coStep === CO_CREATION_STEPS.length - 1 ? (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Final Publish</span>
                    </>
                  ) : (
                    <>
                      <span>Continue to {CO_CREATION_STEPS[coStep + 1]}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TIER 2: HYBRID REVIEW MODE */}
        {activeMode === 'tier2' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Approval Queue ({queue.length} drafts awaiting human sign-off)
              </span>
              {queue.length === 0 && (
                <button
                  onClick={() => setQueue(HYBRID_QUEUE_ITEMS)}
                  className="flex items-center gap-1.5 text-xs text-[#10B981] hover:underline"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reload Sample Queue</span>
                </button>
              )}
            </div>

            {currentCard ? (
              <div className="p-5 rounded-2xl bg-[#0B0F17] border border-[#1E293B] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-[#10B981]">
                      {currentCard.platform} • {currentCard.tone}
                    </span>
                    <h3 className="text-base font-bold text-white mt-0.5">{currentCard.title}</h3>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                      Truth: {currentCard.truthScore}%
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                      Brand Safe: {currentCard.brandSafety}%
                    </span>
                  </div>
                </div>

                {editingId === currentCard.id ? (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={editCaption}
                      onChange={(e) => setEditCaption(e.target.value)}
                      className="w-full p-3 rounded-xl bg-[#0F172A] border border-[#10B981] text-xs text-white focus:outline-none"
                    />
                    <button
                      onClick={() => {
                        setQueue((prev) =>
                          prev.map((q) =>
                            q.id === currentCard.id ? { ...q, caption: editCaption } : q
                          )
                        );
                        setEditingId(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#0B0F17] text-xs font-bold"
                    >
                      Save Copy Edit
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-300 leading-relaxed bg-[#0F172A] p-3.5 rounded-xl border border-[#1E293B]">
                    {currentCard.caption}
                  </p>
                )}

                <div className="text-[11px] font-mono text-slate-400">
                  Visual Cue: <span className="text-slate-200">{currentCard.visualCue}</span>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#1E293B]">
                  <button
                    onClick={() => handleHybridAction(currentCard.id, 'reject')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-semibold transition-all"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingId(currentCard.id);
                      setEditCaption(currentCard.caption);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-slate-200 border border-[#1E293B] text-xs font-semibold transition-all"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => handleHybridAction(currentCard.id, 'approve')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0B0F17] text-xs font-bold transition-all"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve & Dispatch</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-10 rounded-xl border border-dashed border-[#1E293B] text-center text-xs text-slate-400">
                All hybrid review cards have been processed.
              </div>
            )}
          </div>
        )}

        {/* TIER 3: AUTONOMOUS AI MODE */}
        {activeMode === 'tier3' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Autonomous Programmatic Validation Loop
                </h3>
                <p className="text-xs text-slate-400">
                  Zero-touch verification gates prior to scheduled multi-platform dispatch.
                </p>
              </div>
              <button
                onClick={startAutonomousLoop}
                disabled={autoRunning}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0B0F17] text-xs font-bold transition-all disabled:opacity-60"
              >
                <Bot className={`w-4 h-4 ${autoRunning ? 'animate-bounce' : ''}`} />
                <span>{autoRunning ? 'Executing Validation Loop...' : 'Run Autonomous Dispatch'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  title: 'Truthfulness Filter Score',
                  metric: '98.7 / 100',
                  detail: 'Claims cross-checked against verified docs',
                  icon: ShieldCheck,
                },
                {
                  title: 'Brand Safety Check',
                  metric: 'PASS (0 flags)',
                  detail: 'Hex #10B981 & buzzword filter enforced',
                  icon: CheckCircle2,
                },
                {
                  title: 'Visual Anomaly Scanner',
                  metric: '0.02% drift',
                  detail: 'Watermark & aspect-ratio lock verified',
                  icon: ScanEye,
                },
                {
                  title: 'Auto-Dispatch',
                  metric: '3 Channels',
                  detail: 'Meta, LinkedIn & YouTube Shorts queued',
                  icon: Send,
                },
              ].map((gate, index) => {
                const Icon = gate.icon;
                const completed = autoStage > index;
                const active = autoRunning && autoStage === index;

                return (
                  <div
                    key={gate.title}
                    className={`p-4 rounded-xl border transition-all space-y-2 ${
                      completed
                        ? 'bg-[#10B981]/10 border-[#10B981]/50'
                        : active
                        ? 'bg-[#0B0F17] border-[#10B981] animate-pulse'
                        : 'bg-[#0B0F17] border-[#1E293B]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon
                        className={`w-4 h-4 ${
                          completed || active ? 'text-[#10B981]' : 'text-slate-500'
                        }`}
                      />
                      <span className="font-mono text-[10px] text-slate-400">
                        {completed ? 'VERIFIED' : active ? 'SCANNING' : 'STANDBY'}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-white">{gate.title}</h4>
                    <p className="font-mono text-xs text-[#10B981] font-semibold">
                      {gate.metric}
                    </p>
                    <p className="text-[11px] text-slate-400 leading-snug">{gate.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
