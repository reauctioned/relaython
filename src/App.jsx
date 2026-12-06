import React, { useState } from 'react';
import { Plus, Sparkles, ArrowUpRight, Layers, ShieldCheck } from 'lucide-react';

export default function App() {
  const [templates, setTemplates] = useState([
    {
      id: 'tpl-1',
      title: 'Example Template',
      category: 'Media Harness',
      description: 'Default brand-safe campaign template ready for trend blending and multi-channel dispatch.',
    },
  ]);

  const handleAddTemplate = () => {
    const nextNum = templates.length + 1;
    setTemplates((prev) => [
      ...prev,
      {
        id: `tpl-${Date.now()}`,
        title: `Template ${nextNum}`,
        category: 'Custom Blueprint',
        description: 'New campaign template ready to be configured.',
      },
    ]);
  };

  return (
    <div className="min-h-screen bg-[#1F1F1F] flex flex-col">
      {/* Top Navigation */}
      <header className="border-b border-white/10 bg-[#1F1F1F]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FCFDFB] text-[#101719] flex items-center justify-center font-extrabold text-sm">
              T
            </div>
            <span className="text-[#FCFDFB] font-bold tracking-tight text-base">
              Technergy <span className="text-[#10B981] font-medium">Engine</span>
            </span>
          </div>

          <nav className="hidden sm:flex items-center gap-6 text-xs font-medium text-white/70">
            <a href="#templates" className="text-[#FCFDFB] hover:text-[#10B981] transition-colors">
              Templates
            </a>
            <span className="text-white/25">|</span>
            <span className="inline-flex items-center gap-1.5 text-[#10B981] font-mono text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Brand-Safe Mode
            </span>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-14 space-y-12">
        {/* Hero */}
        <section className="space-y-4 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FCFDFB] text-[#101719] text-xs font-semibold shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
            <span>We Don’t Just Build Brands. We Build Growth Engines.</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#FCFDFB] leading-tight">
            Campaign Templates
          </h1>
          <p className="text-sm text-white/65 leading-relaxed">
            Start with an existing template or create a new one to build, preview, and dispatch brand-safe media.
          </p>
        </section>

        {/* Templates Grid */}
        <section id="templates" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="group rounded-2xl bg-[#FCFDFB] text-[#101719] p-6 flex flex-col justify-between min-h-[210px] shadow-xl border border-black/5 transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#101719]/5 text-[#101719]/75">
                    <Layers className="w-3 h-3 text-[#10B981]" />
                    {tpl.category}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#101719]/40 group-hover:text-[#10B981] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                </div>

                <h2 className="text-lg font-bold tracking-tight text-[#101719]">
                  {tpl.title}
                </h2>
                <p className="text-xs text-[#101719]/70 leading-relaxed">
                  {tpl.description}
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-[#101719]/10 flex items-center justify-between text-xs font-semibold text-[#101719]">
                <span>Open Template</span>
                <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              </div>
            </div>
          ))}

          {/* + Add Template Card */}
          <div
            onClick={handleAddTemplate}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleAddTemplate();
            }}
            className="group rounded-2xl bg-[#FCFDFB] text-[#101719] p-6 flex flex-col items-center justify-center gap-3 min-h-[210px] shadow-xl border-2 border-dashed border-[#101719]/20 transition-all duration-200 hover:-translate-y-1 hover:border-[#10B981] cursor-pointer select-none"
          >
            <div className="w-12 h-12 rounded-full bg-[#101719]/5 group-hover:bg-[#10B981]/15 flex items-center justify-center transition-colors">
              <Plus className="w-6 h-6 text-[#101719] group-hover:text-[#10B981] transition-colors" />
            </div>
            <span className="text-sm font-semibold text-[#101719]">Add Template</span>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 py-6 px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-white/50">
          <span>Technergy Global • Brand-Safe Media Harness</span>
          <span className="font-mono">Step-by-Step Build</span>
        </div>
      </footer>
    </div>
  );
}
