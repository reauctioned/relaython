import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, Bot, CalendarDays, Check, Film, Hand, Home, Layers, Radar, ShieldCheck, Sparkles, UsersRound, X } from 'lucide-react';

const TOUR_STEPS = [
  { title: 'Home', description: 'Start a campaign here or return to recent and scheduled templates.', icon: Home, page: 'home' },
  { title: 'Templates', description: 'Each template keeps a campaign’s brand, drafts, settings, and history together. Search, sort, group, or duplicate templates here.', icon: Layers, page: 'templates' },
  { title: 'Social Accounts', description: 'Connect and manage Facebook Pages and YouTube. Page access is used for publishing and available insights.', icon: UsersRound, page: 'oauth' },
  { title: 'Brand Vault', description: 'Save brand voice, visual style, colors, reference links, and brand assets. These details guide script and media generation.', icon: ShieldCheck, page: 'vault' },
  { title: 'Trend Tracker', description: 'Review current Google Trends searches by region, select useful topics, and add a brand response angle.', icon: Radar, page: 'trends' },
  { title: 'Inspiration Tracker', description: 'Save references, set their influence, and carry selected creative cues into a campaign brief.', icon: Hand, page: 'inspiration' },
  { title: 'Idea Board', description: 'Draft or refine a video script or image concept with the campaign’s brand and research context.', icon: Sparkles, page: 'ideas' },
  { title: 'Create Media', description: 'Turn a script into a video or image. Review the result before you publish it.', icon: Film, page: 'video' },
  { title: 'Insights', description: 'Review available performance from your published posts and compare it with public reference Pages.', icon: BarChart3, page: 'insights' },
  { title: 'Automation Modes', description: 'Choose manual, hybrid approval, or AI automation and configure the campaign schedule.', icon: Bot, page: 'modes' },
  { title: 'Content Calendar', description: 'See drafts, scheduled work, published posts, and failures. Reschedule queued items or plan a date for a draft.', icon: CalendarDays, page: 'calendar' },
];

export default function OnboardingGuide({ open, stage, tourStep, onStartTour, onSkip, onOpenConnections, onTourStep, onFinishTour, onNavigateTour }) {
  const [connection, setConnection] = useState({ loading: false, hasPages: false, configured: false, error: '' });

  useEffect(() => {
    if (!open || stage !== 'connect') return undefined;
    let cancelled = false;
    setConnection((current) => ({ ...current, loading: true, error: '' }));
    fetch('/api/meta/status', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not check Page connection.');
        if (!cancelled) {
          setConnection({ loading: false, hasPages: Boolean(result.hasPages), configured: Boolean(result.configured), error: '' });
          if (result.hasPages) onStartTour();
        }
      })
      .catch((error) => { if (!cancelled) setConnection((current) => ({ ...current, loading: false, error: error.message || 'Could not check Page connection.' })); });
    return () => { cancelled = true; };
  }, [open, stage, onStartTour]);

  if (!open) return null;
  if (stage === 'tour') {
    const step = TOUR_STEPS[Math.min(tourStep, TOUR_STEPS.length - 1)];
    const Icon = step.icon;
    return <aside className="fixed bottom-4 right-4 z-[115] w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-[#10B981]/30 bg-[#202626] p-4 shadow-2xl shadow-black/50" aria-label="Product tour">
      <div className="flex items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/20 bg-[#10B981]/10 text-[#10B981]"><Icon className="h-4 w-4" /></span><div><p className="text-[9px] font-bold uppercase tracking-[0.16em] text-emerald-200">Product tour · {tourStep + 1} of {TOUR_STEPS.length}</p><h2 className="mt-1 text-sm font-semibold text-white">{step.title}</h2></div></div><button type="button" onClick={onFinishTour} aria-label="Close product tour" className="rounded-lg p-1.5 text-white/40 hover:bg-white/5 hover:text-white"><X className="h-4 w-4" /></button></div>
      <p className="mt-3 text-xs leading-relaxed text-white/60">{step.description}</p>
      <div className="mt-4 flex items-center justify-between gap-2"><button type="button" onClick={onFinishTour} className="text-[10px] font-semibold text-white/40 hover:text-white/70">Skip tour</button><div className="flex gap-2"><button type="button" disabled={tourStep === 0} onClick={() => { const next = Math.max(0, tourStep - 1); onTourStep(next); onNavigateTour(next); }} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-[10px] font-semibold text-white/65 hover:bg-white/5 disabled:opacity-35"><ArrowLeft className="h-3 w-3" />Back</button>{tourStep < TOUR_STEPS.length - 1 ? <button type="button" onClick={() => { const next = Math.min(TOUR_STEPS.length - 1, tourStep + 1); onTourStep(next); onNavigateTour(next); }} className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-3 py-2 text-[10px] font-bold text-[#101719] hover:bg-emerald-400">Next<ArrowRight className="h-3 w-3" /></button> : <button type="button" onClick={onFinishTour} className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-3 py-2 text-[10px] font-bold text-[#101719] hover:bg-emerald-400">Finish<Check className="h-3 w-3" /></button>}</div></div>
    </aside>;
  }

  const connecting = stage === 'connect';
  return <div className="fixed inset-0 z-[115] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
    <section className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#222626] shadow-2xl">
      <div className="border-b border-white/[0.07] bg-gradient-to-r from-[#10B981]/10 to-transparent p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#10B981]">Relaython getting started</p><h1 id="onboarding-title" className="mt-2 text-xl font-bold">{connecting ? 'Connect your Facebook Page' : 'Welcome to Relaython'}</h1><p className="mt-2 text-xs leading-relaxed text-white/55">{connecting ? 'Connect the Page you manage so campaigns can publish and use available Page insights.' : 'Set up a social Page, then take a short tour of the campaign workspace.'}</p></div><button type="button" onClick={onSkip} aria-label="Skip onboarding" className="rounded-lg p-2 text-white/40 hover:bg-white/5 hover:text-white"><X className="h-4 w-4" /></button></div></div>
      <div className="space-y-4 p-5 sm:p-6">
        {connecting ? <div className={`rounded-xl border p-4 ${connection.hasPages ? 'border-emerald-300/20 bg-emerald-300/5' : 'border-white/10 bg-[#1F1F1F]'}`}>
          <div className="flex items-start gap-3"><span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${connection.hasPages ? 'bg-emerald-300/10 text-emerald-200' : 'bg-white/5 text-white/45'}`}>{connection.hasPages ? <Check className="h-4 w-4" /> : <UsersRound className="h-4 w-4" />}</span><div><p className="text-xs font-semibold text-white/85">{connection.loading ? 'Checking your connection…' : connection.hasPages ? 'Facebook Page connected' : connection.configured ? 'Ready to connect' : 'Meta app setup required'}</p><p className="mt-1 text-[10px] leading-relaxed text-white/45">{connection.hasPages ? 'Great, your Page is available. Continue to the workspace tour.' : connection.configured ? 'Relaython will ask Meta which Pages your account can manage. Choose the Page you want to use.' : 'Configure the Meta app ID, app secret, and redirect URI in .env.local first. Social Accounts shows the full setup steps.'}</p></div></div>
          {connection.error && <p role="alert" className="mt-3 text-[10px] text-rose-200">{connection.error}</p>}
        </div> : <div className="grid gap-2 sm:grid-cols-2"><div className="rounded-xl border border-white/10 bg-[#1F1F1F] p-3"><Layers className="h-4 w-4 text-[#10B981]" /><p className="mt-2 text-[11px] font-semibold">Organize campaigns</p><p className="mt-1 text-[10px] leading-relaxed text-white/45">Keep brand details, content, and publishing settings in templates.</p></div><div className="rounded-xl border border-white/10 bg-[#1F1F1F] p-3"><CalendarDays className="h-4 w-4 text-[#10B981]" /><p className="mt-2 text-[11px] font-semibold">Plan and review</p><p className="mt-1 text-[10px] leading-relaxed text-white/45">Draft, review, schedule, and track campaign posts.</p></div></div>}
        <div className="flex flex-wrap justify-between gap-2 border-t border-white/5 pt-4"><button type="button" onClick={onSkip} className="rounded-lg px-3 py-2 text-xs font-semibold text-white/45 hover:bg-white/5 hover:text-white">Skip for now</button><div className="flex flex-wrap gap-2">{!connecting && <button type="button" onClick={onStartTour} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Take the tour</button>}{connecting && !connection.hasPages && <button type="button" onClick={onOpenConnections} disabled={connection.loading} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-40">Open Social Accounts</button>}<button type="button" onClick={connecting && connection.hasPages ? onStartTour : onOpenConnections} disabled={connecting && connection.loading} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:opacity-40">{connecting ? connection.hasPages ? 'Continue to tour' : 'Connect a Page' : 'Set up a Page'}<ArrowRight className="h-3.5 w-3.5" /></button></div></div>
      </div>
    </section>
  </div>;
}

export { TOUR_STEPS };
