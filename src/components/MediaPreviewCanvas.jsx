import React, { useState } from 'react';
import {
  Play,
  Pause,
  Film,
  Instagram,
  Linkedin,
  Twitter,
  ShieldCheck,
  Sparkles,
  Heart,
  MessageCircle,
  Share2,
} from 'lucide-react';

export default function MediaPreviewCanvas({
  captionText,
  watermarkEnabled,
  activeTone,
  selectedTrendTitle,
}) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [socialPlatform, setSocialPlatform] = useState('instagram');

  return (
    <section id="section-04" className="space-y-4">
      {/* Numbered Section Anchor */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
            04
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              Media Preview & Brand Vault Canvas
            </h2>
            <p className="text-xs text-slate-400">
              Live motion-graphics B-roll viewport with watermark lock and channel-specific post previews.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Video Player Mock */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Film className="w-4 h-4 text-[#10B981]" />
              <span>Motion Graphics & B-Roll Render Viewport</span>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0B0F17] border border-[#1E293B] text-emerald-400">
              1080p • 60FPS
            </span>
          </div>

          {/* Mock Video Frame */}
          <div className="relative h-72 sm:h-80 rounded-xl overflow-hidden bg-gradient-to-br from-[#0B0F17] via-[#0F172A] to-[#064E3B]/40 border border-[#1E293B] flex flex-col justify-between p-5">
            {/* Animated background grid */}
            <div className="absolute inset-0 tech-grid-bg opacity-50 pointer-events-none" />

            {/* Top HUD */}
            <div className="relative z-10 flex items-center justify-between text-[10px] font-mono">
              <span className="px-2 py-1 rounded bg-black/50 border border-white/10 text-emerald-300 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" />
                B-ROLL: {selectedTrendTitle || 'TECHNERGY ARCHITECTURE'}
              </span>
              <span className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-300">
                TONE: {activeTone.toUpperCase()}
              </span>
            </div>

            {/* Center Kinetic Typography Overlay */}
            <div className="relative z-10 my-auto text-center space-y-2 px-4">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#10B981] text-[#0B0F17] font-mono text-[10px] font-extrabold uppercase tracking-widest">
                {isPlaying ? 'LIVE MOTION PREVIEW' : 'PAUSED FRAME'}
              </span>
              <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight leading-snug max-w-md mx-auto">
                {selectedTrendTitle || 'We Don’t Just Build Brands. We Build Growth Engines.'}
              </h3>
              <p className="text-xs text-emerald-200/90 font-mono">
                #10B981 • ZERO HALLUCINATION DISPATCH
              </p>
            </div>

            {/* Bottom Controls + Watermark */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <button
                onClick={() => setIsPlaying((p) => !p)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 border border-white/15 text-xs font-semibold text-white transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 text-[#10B981]" /> : <Play className="w-3.5 h-3.5 text-[#10B981]" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              {/* Watermark Overlay */}
              {watermarkEnabled && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0B0F17]/85 border border-[#10B981]/50 text-[10px] font-mono text-white shadow-lg">
                  <ShieldCheck className="w-3 h-3 text-[#10B981]" />
                  <span>TECHNERGY</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Social Post Preview Toggles */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-200">Social Post Preview</span>
              <div className="p-1 rounded-xl bg-[#0B0F17] border border-[#1E293B] flex gap-1 text-[11px]">
                {[
                  { id: 'instagram', label: 'IG Reel', icon: Instagram },
                  { id: 'linkedin', label: 'LinkedIn', icon: Linkedin },
                  { id: 'x', label: 'X Thread', icon: Twitter },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = socialPlatform === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setSocialPlatform(tab.id)}
                      className={`px-2.5 py-1 rounded-lg flex items-center gap-1 font-medium transition-colors ${
                        active
                          ? 'bg-[#10B981] text-[#0B0F17] font-bold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Channel Card */}
            <div className="p-4 rounded-xl bg-[#0B0F17] border border-[#1E293B] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#10B981]/20 border border-[#10B981]/50 flex items-center justify-center font-mono text-xs font-bold text-[#10B981]">
                    TG
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">Technergy Global</p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      {socialPlatform === 'instagram'
                        ? '@technergy.global • Reel'
                        : socialPlatform === 'linkedin'
                        ? 'Technergy Global • Carousel'
                        : '@TechnergyHQ • 1/4 Thread'}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-[#10B981]">VERIFIED</span>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                {captionText}
              </p>

              <div className="pt-2 border-t border-[#1E293B] flex items-center justify-between text-slate-400 text-[11px]">
                <span className="flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 text-rose-400" /> 1.4k
                </span>
                <span className="flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5 text-sky-400" /> 92
                </span>
                <span className="flex items-center gap-1">
                  <Share2 className="w-3.5 h-3.5 text-[#10B981]" /> 318
                </span>
              </div>
            </div>
          </div>

          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between pt-2 border-t border-[#1E293B]">
            <span>ASPECT RATIO</span>
            <span className="text-slate-200">
              {socialPlatform === 'instagram'
                ? '9:16 Vertical'
                : socialPlatform === 'linkedin'
                ? '4:5 Carousel'
                : '16:9 Media Card'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
