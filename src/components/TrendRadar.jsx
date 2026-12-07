import React, { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, LoaderCircle, Plus, Radar, RefreshCw, TrendingUp } from 'lucide-react';

const REGIONS = [
  { code: 'GLOBAL', label: 'Global' },
  { code: 'NP', label: 'Nepal' }, { code: 'IN', label: 'India' }, { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' }, { code: 'CA', label: 'Canada' }, { code: 'AU', label: 'Australia' },
  { code: 'DE', label: 'Germany' }, { code: 'FR', label: 'France' }, { code: 'JP', label: 'Japan' }, { code: 'BR', label: 'Brazil' },
];

function formatTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

const CAMPAIGN_TERMS = new Set('brand branding business marketing advertising campaign creator creators content social media product launch startup small business ecommerce retail customer audience engagement growth design technology tech ai software app digital website finance fitness food travel education fashion beauty gaming sustainability'.split(' '));
const CULTURE_TERMS = new Set('gta grand theft auto pop culture cultural entertainment game games gaming movie movies film films trailer release launch album music song songs artist celebrity celebrities actor actress show series season episode anime manga meme memes viral challenge concert tour festival award awards sports sport match finals championship football basketball cricket soccer olympics celebrity fandom fandoms'.split(' '));
const LOW_FIT_PHRASES = ['natural disaster', 'breaking news', 'mass shooting', 'violent attack', 'fatal accident', 'death toll', 'election results', 'war crimes'];
const STOP_WORDS = new Set('about after again against all also and any are because been before being between but can could did does for from had has have how into its just more most not now of off on once only other our out over she should some than that the their them then there these they this those through too under use was were what when where which while who will with would you your'.split(' '));

function getCampaignFit(query, template) {
  const normalizedQuery = query.toLocaleLowerCase();
  if (LOW_FIT_PHRASES.some((phrase) => normalizedQuery.includes(phrase))) return false;
  const terms = normalizedQuery.match(/[a-z0-9]+/g) || [];

  const templateText = [template.name, template.description, template.tags]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase();
  const templateTerms = new Set((templateText.match(/[a-z0-9]+/g) || []).filter((term) => term.length > 2 && !STOP_WORDS.has(term)));
  const hasTemplateMatch = terms.some((term) => templateTerms.has(term));
  const hasCampaignContext = terms.some((term) => CAMPAIGN_TERMS.has(term));
  const hasCultureMoment = terms.some((term) => CULTURE_TERMS.has(term)) || /\bgta\s*(?:vi|6)\b|\bgrand theft auto\b/i.test(query);
  return hasTemplateMatch || hasCampaignContext || hasCultureMoment;
}

export default function TrendRadar({ template, onUpdate, onOpenIdeas }) {
  const [region, setRegion] = useState('NP');
  const [feed, setFeed] = useState(null);
  const [selected, setSelected] = useState(() => new Set(template.trendKeywords || []));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [manualKeyword, setManualKeyword] = useState('');
  const [campaignFitOnly, setCampaignFitOnly] = useState(true);
  const [trendAngles, setTrendAngles] = useState(() => template.trendAngles || {});

  useEffect(() => {
    setSelected(new Set(template.trendKeywords || []));
    setTrendAngles(template.trendAngles || {});
  }, [template.id, template.trendKeywords, template.trendAngles]);

  const loadTrends = async (nextRegion = region) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/trends?geo=${encodeURIComponent(nextRegion)}`, { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load current trends.');
      setFeed(result);
    } catch (loadError) {
      setError(loadError.message || 'Could not load current trends.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTrends('NP'); }, []);

  const toggleKeyword = (keyword) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(keyword)) next.delete(keyword);
    else if (next.size < 20) next.add(keyword);
    return next;
  });

  const addManualKeyword = (event) => {
    event.preventDefault();
    const keyword = manualKeyword.trim().slice(0, 80);
    if (!keyword || selected.size >= 20) return;
    setSelected((current) => new Set([...current, keyword]));
    setManualKeyword('');
  };

  const useKeywords = () => {
    const trendKeywords = [...selected].slice(0, 20);
    const selectedAngles = Object.fromEntries(trendKeywords.map((keyword) => [keyword, (trendAngles[keyword] || '').trim().slice(0, 300)]).filter(([, angle]) => angle));
    onUpdate({ trendKeywords, trendAngles: selectedAngles });
    onOpenIdeas();
  };

  const visibleTrends = (feed?.items || []).filter((item) => !campaignFitOnly || getCampaignFit(item.query, template));

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:px-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Campaign insights · {template.code}</p><h1 className="mt-1 text-2xl font-bold">Trend Radar</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Discover rising search topics by country, choose keywords that fit your campaign, and carry them into your script brief.</p></div>
        <div className="flex items-center gap-2 rounded-full border border-[#10B981]/20 bg-[#10B981]/5 px-3 py-1.5 text-[10px] font-semibold text-emerald-200"><Radar className="h-3.5 w-3.5" />Google Trends feed</div>
      </header>

      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="text-xs text-white/55">Country / region<select value={region} onChange={(event) => { const next = event.target.value; setRegion(next); loadTrends(next); }} className="mt-2 h-10 min-w-48 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none">{REGIONS.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label>
          <button type="button" onClick={() => loadTrends()} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-semibold text-white/75 hover:bg-white/5 disabled:opacity-50">{loading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}{loading ? 'Refreshing…' : 'Refresh trends'}</button>
        </div>
        {feed && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3 text-[10px] text-white/40"><span>{visibleTrends.length} campaign-ready of {feed.items.length} trending searches · {REGIONS.find((item) => item.code === feed.geo)?.label || feed.geo}</span><span>Updated {formatTime(feed.fetchedAt)}</span></div>}
        {feed?.items?.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold text-white/80">Trend filters</p><p className="mt-1 text-[10px] text-white/40">Surface campaign topics, major launches, and pop-culture moments a brand could respond to.</p></div><div className="inline-flex rounded-lg border border-white/10 bg-[#1F1F1F] p-1"><button type="button" aria-pressed={campaignFitOnly} onClick={() => setCampaignFitOnly(true)} className={`rounded-md px-3 py-1.5 text-[10px] font-semibold transition ${campaignFitOnly ? 'bg-[#10B981]/15 text-emerald-200' : 'text-white/50 hover:text-white/80'}`}>Campaign fit</button><button type="button" aria-pressed={!campaignFitOnly} onClick={() => setCampaignFitOnly(false)} className={`rounded-md px-3 py-1.5 text-[10px] font-semibold transition ${!campaignFitOnly ? 'bg-[#10B981]/15 text-emerald-200' : 'text-white/50 hover:text-white/80'}`}>All trends</button></div></div>}
        {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-200">{error}</p>}
        {loading && !feed && <div className="flex min-h-40 items-center justify-center gap-3 text-xs text-white/50"><LoaderCircle className="h-5 w-5 animate-spin text-[#10B981]" />Loading current searches…</div>}
        {!loading && !error && !feed && <div className="rounded-lg border border-dashed border-white/10 p-6 text-center text-xs text-white/45">No trend data loaded yet.</div>}
        {feed?.items?.length > 0 && visibleTrends.length > 0 && <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{visibleTrends.map((item) => {
          const checked = selected.has(item.query);
          const index = feed.items.findIndex((trend) => trend.id === item.id);
          return <label key={item.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${checked ? 'border-[#10B981]/50 bg-[#10B981]/5' : 'border-white/10 bg-[#1F1F1F] hover:border-white/25'}`}>
            <input type="checkbox" checked={checked} disabled={!checked && selected.size >= 20} onChange={() => toggleKeyword(item.query)} className="mt-1 accent-[#10B981] disabled:opacity-40" />
            <span className="min-w-0 flex-1"><span className="flex items-start justify-between gap-2"><span className="text-xs font-semibold text-white/90">{item.query}</span><span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 font-mono text-[9px] text-white/45">#{index + 1}</span></span><span className="mt-1 flex items-center gap-1 text-[10px] text-white/40"><TrendingUp className="h-3 w-3 text-[#10B981]" />{item.traffic ? `${item.traffic} searches` : 'Trending search'}</span></span>
          </label>;
        })}</div>}
        {feed?.items?.length > 0 && visibleTrends.length === 0 && <div className="rounded-lg border border-dashed border-white/10 p-6 text-center"><p className="text-xs font-semibold text-white/70">No campaign-fit trends in this feed</p><p className="mt-1 text-[10px] text-white/40">Try another region, switch to All trends, or add your own campaign keyword below.</p></div>}
        {feed?.sourceUrl && <a href={feed.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300 hover:text-emerald-200">Open Google Trends source <ExternalLink className="h-3 w-3" /></a>}
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
        <form onSubmit={addManualKeyword} className="flex items-end gap-2 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><label className="min-w-0 flex-1 text-xs text-white/55">Add your own keyword<input value={manualKeyword} onChange={(event) => setManualKeyword(event.target.value)} maxLength={80} placeholder="e.g. responsible AI for small business" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label><button type="submit" disabled={!manualKeyword.trim() || selected.size >= 20} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-semibold text-white/75 hover:bg-white/5 disabled:opacity-40"><Plus className="h-3.5 w-3.5" />Add</button></form>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#10B981]/20 bg-[#10B981]/5 p-5"><div><p className="text-xs font-semibold text-emerald-100">Selected keywords</p><p className="mt-1 text-[11px] text-white/50">{selected.size ? [...selected].join(' · ') : 'Choose a trend or add a keyword to start.'}</p><p className="mt-2 text-[10px] text-white/35">Up to 20 keywords will guide the next script draft.</p></div><button type="button" onClick={useKeywords} disabled={!selected.size} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40">Use in Idea Board <ArrowRight className="h-3.5 w-3.5" /></button></div>
      </section>
      {selected.size > 0 && <section className="space-y-3 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><p className="text-xs font-semibold text-white/85">Brand response angle <span className="font-normal text-white/40">· optional</span></p><p className="mt-1 text-[10px] text-white/45">For each selected trend, add a simple way this template could join the conversation without forcing the reference.</p></div><div className="grid gap-3 sm:grid-cols-2">{[...selected].map((keyword) => <label key={keyword} className="text-[11px] text-white/65">{keyword}<textarea rows={2} maxLength={300} value={trendAngles[keyword] || ''} onChange={(event) => setTrendAngles((current) => ({ ...current, [keyword]: event.target.value }))} placeholder="e.g. Use the launch as a timely hook to explain how our product solves a related problem." className="mt-1.5 w-full resize-y rounded-lg border border-white/10 bg-[#1F1F1F] p-2.5 text-xs text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label>)}</div><p className="text-[10px] text-white/35">These angles and selected keywords are saved to the template and shared with the Idea Board when you continue.</p></section>}
      <p className="text-[10px] leading-relaxed text-white/35">These are Google search trends, not a live tracker of which brands are posting about them. Brand opportunities includes campaign terms, template matches, and recognizable pop-culture or launch topics; review each trend for brand fit before using it. Feed requests are cached for 15 minutes.</p>
    </main>
  );
}
