import React, { useState } from 'react';
import {
  Plus,
  Layers,
  ShieldCheck,
  Zap,
  Play,
  X,
  Check,
} from 'lucide-react';
import { TONE_PRESETS } from '../data/mockData';

const PLATFORM_OPTIONS = ['Instagram', 'LinkedIn', 'X', 'YouTube Shorts'];
const TIER_OPTIONS = [
  'Tier 1: Co-Creation',
  'Tier 2: Hybrid Review',
  'Tier 3: Autonomous AI',
];

export default function CampaignDashboard({
  templates,
  selectedTemplateId,
  onSelectTemplate,
  onCreateTemplate,
  onLaunchTemplate,
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    tier: 'Tier 2: Hybrid Review',
    creditCap: 100,
    tone: 'Corporate Authoritative',
    platforms: ['LinkedIn', 'Instagram'],
  });

  const togglePlatform = (platform) => {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(platform)
        ? prev.platforms.filter((p) => p !== platform)
        : [...prev.platforms, platform],
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onCreateTemplate({
      ...form,
      id: `tpl-${Date.now()}`,
      runsThisWeek: 0,
      avgSafetyScore: 99.0,
    });
    setForm({
      name: '',
      description: '',
      tier: 'Tier 2: Hybrid Review',
      creditCap: 100,
      tone: 'Corporate Authoritative',
      platforms: ['LinkedIn', 'Instagram'],
    });
    setIsModalOpen(false);
  };

  return (
    <section id="section-01" className="space-y-4">
      {/* Numbered Section Anchor */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
            01
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              Campaign Template Dashboard
            </h2>
            <p className="text-xs text-slate-400">
              Select a pre-governed media blueprint or configure a new automated harness.
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0B0F17] text-xs font-bold transition-all shadow-[0_0_20px_rgba(16,185,129,0.25)]"
        >
          <Plus className="w-4 h-4" />
          <span>New Campaign Template</span>
        </button>
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {templates.map((tpl) => {
          const isSelected = selectedTemplateId === tpl.id;
          return (
            <div
              key={tpl.id}
              onClick={() => onSelectTemplate(tpl)}
              className={`glass-panel glass-panel-hover rounded-2xl p-5 cursor-pointer flex flex-col justify-between gap-4 ${
                isSelected ? 'border-[#10B981] ring-1 ring-[#10B981]/40' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-emerald-300 border border-[#1E293B]">
                    {tpl.tier}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-[#10B981]" />
                    {tpl.avgSafetyScore}%
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-white leading-snug">{tpl.name}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed line-clamp-2">
                    {tpl.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {tpl.platforms.map((platform) => (
                    <span
                      key={platform}
                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#0B0F17] border border-[#1E293B] text-slate-300"
                    >
                      {platform}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#1E293B] flex items-center justify-between text-[11px]">
                <div className="font-mono text-slate-400">
                  Cap: <span className="text-slate-200">{tpl.creditCap} cr</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLaunchTemplate(tpl);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#10B981]/15 hover:bg-[#10B981] text-[#10B981] hover:text-[#0B0F17] font-semibold transition-colors"
                >
                  <Play className="w-3 h-3" />
                  <span>Load</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Template Creation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form
            onSubmit={handleSubmit}
            className="glass-panel w-full max-w-lg rounded-2xl p-6 space-y-5 shadow-2xl border border-[#1E293B]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#10B981]" />
                <h3 className="text-sm font-bold text-white">Create Campaign Template</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Template Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Q4 Enterprise AI Benchmark Series"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-xl bg-[#0B0F17] border border-[#1E293B] text-white focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Narrative Objective
                </label>
                <textarea
                  rows={2}
                  placeholder="Describe the output format, B-roll pacing, and conversion CTA..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#0B0F17] border border-[#1E293B] text-white focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1.5">
                    Automation Tier
                  </label>
                  <select
                    value={form.tier}
                    onChange={(e) => setForm({ ...form, tier: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#0B0F17] border border-[#1E293B] text-white focus:border-[#10B981] focus:outline-none"
                  >
                    {TIER_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1.5">
                    Default Tone
                  </label>
                  <select
                    value={form.tone}
                    onChange={(e) => setForm({ ...form, tone: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#0B0F17] border border-[#1E293B] text-white focus:border-[#10B981] focus:outline-none"
                  >
                    {TONE_PRESETS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Video Credit Cap: <span className="font-mono text-[#10B981]">{form.creditCap} credits</span>
                </label>
                <input
                  type="range"
                  min={25}
                  max={300}
                  step={5}
                  value={form.creditCap}
                  onChange={(e) => setForm({ ...form, creditCap: Number(e.target.value) })}
                  className="w-full accent-[#10B981]"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Target Social Platforms
                </label>
                <div className="flex flex-wrap gap-2">
                  {PLATFORM_OPTIONS.map((p) => {
                    const active = form.platforms.includes(p);
                    return (
                      <button
                        type="button"
                        key={p}
                        onClick={() => togglePlatform(p)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-all ${
                          active
                            ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]'
                            : 'bg-[#0B0F17] border-[#1E293B] text-slate-400'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        <span>{p}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E293B]">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#1E293B] text-xs text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0B0F17] text-xs font-bold flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Save Template</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
