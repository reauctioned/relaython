import React, { useMemo, useState } from 'react';
import { CheckCircle2, CircleAlert, Clock3, DollarSign, ExternalLink, Film, Image as ImageIcon, Search, ScrollText } from 'lucide-react';

const CHANNEL_LABELS = {
  'instagram-reels': 'Instagram Reels',
  'facebook-reels': 'Facebook Reels',
  tiktok: 'TikTok',
  'youtube-shorts': 'YouTube Shorts',
  'image-post': 'Image post',
  'facebook-image': 'Facebook image',
  facebook: 'Facebook Page',
  youtube: 'YouTube',
  instagram: 'Instagram Reel',
};

function formatDate(value) {
  if (!value) return 'Time unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Time unavailable' : date.toLocaleString();
}

function demoGenerationEntries() {
  const now = new Date();
  const firstDate = new Date(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - 8), 10, 15).toISOString();
  const secondDate = new Date(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - 3), 14, 30).toISOString();
  const demoTemplate = { id: 'demo-sample', code: 'DEMO', title: 'Illustrative campaign' };
  return [
    { id: 'demo-image-cost', template: demoTemplate, kind: 'generation', title: 'Demo image generated', status: 'completed', timestamp: firstDate, channels: ['image-post'], model: 'Gemini image AI · demo entry', resolution: '1K', cost: 0.07, demo: true, detail: 'Illustrative demo record only; this was not generated and is not a real charge.' },
    { id: 'demo-video-cost', template: demoTemplate, kind: 'generation', title: 'Demo video generated', status: 'completed', timestamp: secondDate, channels: ['facebook-reels'], model: 'Gemini video AI · demo entry', duration: 18, resolution: '720p', cost: 1.26, demo: true, detail: 'Illustrative demo record only; this was not generated and is not a real charge.' },
  ];
}

export default function CampaignActivityLog({ templates }) {
  const [filter, setFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [templateFilter, setTemplateFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [search, setSearch] = useState('');
  const entries = useMemo(() => [...templates.flatMap((template) => {
    const events = [];
    const jobs = template.videoEvents?.length ? template.videoEvents : (template.videoJob ? [template.videoJob] : []);
    for (const job of jobs) if (job?.createdAt) events.push({
      id: `${template.id}-${job.id || `video-${job.createdAt}`}`,
      template,
      kind: 'generation',
      title: job.status === 'completed' ? 'Video generated' : job.status === 'failed' ? 'Video generation failed' : 'Video generation started',
      status: job.status || 'unknown',
      timestamp: job.createdAt,
      channels: job.channels || [],
      model: job.model,
      duration: job.duration,
      resolution: job.resolution,
      cost: job.estimatedCostUsd,
      detail: job.error,
    });
    const imageJobs = template.imageEvents?.length ? template.imageEvents : (template.imageJob ? [template.imageJob] : []);
    for (const job of imageJobs) if (job?.createdAt) events.push({
      id: `${template.id}-${job.id || `image-${job.createdAt}`}`,
      template,
      kind: 'generation',
      title: job.status === 'completed' ? 'Image generated' : job.status === 'failed' ? 'Image generation failed' : 'Image generation started',
      status: job.status || 'unknown',
      timestamp: job.createdAt,
      channels: ['image-post'],
      model: job.model,
      resolution: job.resolution,
      cost: job.estimatedCostUsd,
      detail: job.error,
    });
    const job = template.videoJob;
    const approvals = template.approvalEvents?.length ? template.approvalEvents : (template.publishReview?.status === 'approved' ? [template.publishReview] : []);
    for (const approval of approvals) if (approval?.status === 'approved' && approval.approvedAt) events.push({
      id: `${template.id}-${approval.id || `approved-${approval.approvedAt}`}`,
      template,
      kind: 'approval',
      title: 'Approved for publishing',
      status: 'approved',
      timestamp: approval.approvedAt,
      channels: approval.channels || job?.channels || [],
      model: approval.model || job?.model,
      duration: approval.duration ?? job?.duration,
      resolution: approval.resolution || job?.resolution,
      cost: approval.estimatedCostUsd ?? job?.estimatedCostUsd,
    });
    const publishEvents = template.publishEvents?.length ? template.publishEvents : (template.publishResult ? [template.publishResult] : []);
    for (const publish of publishEvents) {
      const isPublished = publish.status === 'published';
      const isPartial = publish.status === 'partial';
      const timestamp = isPublished ? publish.publishedAt : publish.attemptedAt;
      if (!timestamp) continue;
      const destinations = publish.destinations || [];
      events.push({
        id: `${template.id}-${publish.id || `published-${timestamp}`}`,
        template,
        kind: 'publish',
        title: isPublished ? `Published to ${destinations.length > 1 ? `${destinations.length} platforms` : 'social account'}` : isPartial ? 'Partially published' : 'Publishing failed',
        status: publish.status || 'failed',
        timestamp,
        channels: destinations.length ? destinations.map((destination) => destination.platform) : [publish.mediaType === 'image' ? 'facebook-image' : 'facebook-reels'],
        pageName: destinations.map((destination) => destination.accountName).filter(Boolean).join(', ') || publish.pageName,
        postId: publish.postId,
        permalinkUrl: publish.permalinkUrl,
        detail: publish.error,
        destinations,
      });
    }
    for (const run of template.automationEvents || []) if (run?.timestamp) events.push({
      id: `${template.id}-${run.id}`,
      template,
      kind: 'automation',
      title: run.title || 'Scheduled campaign update',
      status: run.status || 'unknown',
      timestamp: run.timestamp,
      channels: [run.mediaType === 'image' ? 'facebook-image' : 'facebook-reels'],
      detail: run.detail,
      model: `${run.mode || 'manual'} mode`,
    });
    return events;
  }), ...demoGenerationEntries()].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)), [templates]);
  const now = new Date();
  const currentMonthEntries = entries.filter((entry) => {
    const date = new Date(entry.timestamp);
    return entry.kind === 'generation' && entry.status === 'completed' && date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  });
  const actualMonthEntries = currentMonthEntries.filter((entry) => !entry.demo);
  const demoMonthEntries = currentMonthEntries.filter((entry) => entry.demo);
  const sumCost = (items) => items.reduce((sum, entry) => sum + (Number(entry.cost) || 0), 0);
  const monthName = now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const visible = entries.filter((entry) => {
    if (filter !== 'all' && entry.status !== filter) return false;
    if (kindFilter !== 'all' && entry.kind !== kindFilter) return false;
    if (templateFilter !== 'all' && entry.template.id !== templateFilter) return false;
    if (dateFilter !== 'all') {
      const days = Number(dateFilter);
      if (new Date(entry.timestamp).getTime() < Date.now() - days * 24 * 60 * 60 * 1000) return false;
    }
    const query = search.trim().toLocaleLowerCase();
    if (query) {
      const haystack = [entry.title, entry.status, entry.template.title, entry.template.code, entry.pageName, entry.postId, entry.model, entry.detail, ...(entry.channels || [])].filter(Boolean).join(' ').toLocaleLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
  const resetFilters = () => { setFilter('all'); setKindFilter('all'); setTemplateFilter('all'); setDateFilter('all'); setSearch(''); };

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 px-6 py-8 sm:px-10">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Workspace activity</p><h1 className="mt-1 text-2xl font-bold">Campaign Logs</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Review generation, approval, and social publishing activity saved with your templates.</p></div></header>

      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-4 shadow-lg">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1.5fr)_repeat(4,minmax(130px,1fr))_auto]">
          <label className="relative block"><span className="sr-only">Search campaign activity</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search campaigns, Pages, IDs…" className="h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] pl-9 pr-3 text-xs text-white placeholder:text-white/35 focus:border-[#10B981] focus:outline-none" /></label>
          <label className="text-[10px] text-white/45">Status<select value={filter} onChange={(event) => setFilter(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-2 text-xs text-white focus:border-[#10B981] focus:outline-none"><option value="all">All statuses</option><option value="completed">Generated</option><option value="preparing">Preparing</option><option value="awaiting-approval">Awaiting approval</option><option value="publishing">Publishing</option><option value="skipped">Skipped</option><option value="failed">Failed</option><option value="partial">Partially published</option><option value="approved">Approved</option><option value="published">Published</option><option value="generating">In progress</option></select></label>
          <label className="text-[10px] text-white/45">Event type<select value={kindFilter} onChange={(event) => setKindFilter(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-2 text-xs text-white focus:border-[#10B981] focus:outline-none"><option value="all">All event types</option><option value="generation">Media generation</option><option value="automation">Scheduled runs</option><option value="approval">Approvals</option><option value="publish">Publishing</option></select></label>
          <label className="text-[10px] text-white/45">Campaign<select value={templateFilter} onChange={(event) => setTemplateFilter(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-2 text-xs text-white focus:border-[#10B981] focus:outline-none"><option value="all">All campaigns</option>{templates.map((template) => <option key={template.id} value={template.id}>{template.code} · {template.title}</option>)}</select></label>
          <label className="text-[10px] text-white/45">Date range<select value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-2 text-xs text-white focus:border-[#10B981] focus:outline-none"><option value="all">Any time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label>
          <button type="button" onClick={resetFilters} className="self-end rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/60 hover:bg-white/5">Reset</button>
        </div>
      </section>

      <section aria-label="Monthly generation costs" className="space-y-3 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
        <div><h2 className="flex items-center gap-2 text-sm font-semibold"><DollarSign className="h-4 w-4 text-[#10B981]" />Generation costs · {monthName}</h2><p className="mt-1 text-xs text-white/45">Recorded estimates across all campaigns. Provider billing may differ from these estimates.</p></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <article className="rounded-xl border border-white/5 bg-[#1F1F1F] p-4"><p className="text-[9px] font-semibold uppercase tracking-wide text-white/40">Actual recorded spend</p><p className="mt-2 text-2xl font-bold text-white/85">${sumCost(actualMonthEntries).toFixed(2)}</p><p className="mt-1 text-[10px] text-white/35">{actualMonthEntries.length} completed generation{actualMonthEntries.length === 1 ? '' : 's'} this month</p></article>
          <article className="rounded-xl border border-white/5 bg-[#1F1F1F] p-4"><p className="text-[9px] font-semibold uppercase tracking-wide text-white/40">Images · actual</p><p className="mt-2 text-2xl font-bold text-white/85">${sumCost(actualMonthEntries.filter((entry) => entry.channels.includes('image-post'))).toFixed(2)}</p><p className="mt-1 text-[10px] text-white/35">Completed image generations</p></article>
          <article className="rounded-xl border border-white/5 bg-[#1F1F1F] p-4"><p className="text-[9px] font-semibold uppercase tracking-wide text-white/40">Videos · actual</p><p className="mt-2 text-2xl font-bold text-white/85">${sumCost(actualMonthEntries.filter((entry) => !entry.channels.includes('image-post'))).toFixed(2)}</p><p className="mt-1 text-[10px] text-white/35">Completed video generations</p></article>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#ffd34d]/15 bg-[#ffd34d]/[0.04] px-3 py-2.5"><div><p className="text-[10px] font-semibold text-[#ffe59a]">Demo examples · not real charges</p><p className="mt-1 text-[9px] text-white/40">A sample image at $0.07 and an 18-second video at $1.26 are included below to demonstrate cost logging.</p></div><p className="font-mono text-sm font-bold text-[#ffe59a]">${sumCost(demoMonthEntries).toFixed(2)}</p></div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#262626] shadow-lg"><div className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div className="flex items-center gap-2 text-sm font-semibold"><ScrollText className="h-4 w-4 text-[#10B981]" />Activity history</div><span className="text-[10px] text-white/40">{visible.length} of {entries.length} {entries.length === 1 ? 'event' : 'events'}</span></div>
        {visible.length ? <div className="divide-y divide-white/5">{visible.map((entry) => {
          const approved = entry.status === 'approved' || entry.status === 'published';
          const failed = entry.status === 'failed';
          const partial = entry.status === 'partial';
          const Icon = approved ? CheckCircle2 : failed ? CircleAlert : entry.kind === 'generation' ? (entry.channels.includes('image-post') ? ImageIcon : Film) : Clock3;
          return (
            <article key={entry.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="flex min-w-0 items-start gap-3">
                <div className={`mt-0.5 rounded-lg border p-2 ${approved ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-300' : partial ? 'border-amber-300/20 bg-amber-300/5 text-amber-200' : failed ? 'border-rose-400/20 bg-rose-400/5 text-rose-300' : 'border-white/10 bg-white/5 text-[#10B981]'}`}><Icon className="h-4 w-4" /></div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="text-xs font-semibold">{entry.title}</h2><span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] uppercase tracking-wide text-white/45">{entry.status}</span></div>
                  <p className="mt-1 truncate text-xs text-white/60">{entry.template.code} · {entry.template.title}{entry.pageName ? ` · ${entry.pageName}` : ''}</p>
                  <p className="mt-1 text-[10px] text-white/40">{[entry.model, entry.duration && `${entry.duration}s`, entry.resolution].filter(Boolean).join(' · ') || 'Campaign activity'}{Number.isFinite(entry.cost) ? ` · est. $${entry.cost.toFixed(2)}` : ''}{entry.postId ? ` · post ${entry.postId}` : ''}</p>
                  {entry.detail && <p className="mt-1 text-[10px] text-rose-200/70">{entry.detail}</p>}
                  {(entry.destinations || []).map((destination) => (
                    <div key={`${destination.platform}-${destination.postId || destination.status}`} className="mt-2 text-[10px] text-white/50">
                      {destination.accountName || CHANNEL_LABELS[destination.platform] || destination.platform}: {destination.status}{destination.postId ? ` · ${destination.postId}` : ''}{destination.error ? ` · ${destination.error}` : ''}{destination.permalinkUrl && <> · <a href={destination.permalinkUrl} target="_blank" rel="noreferrer" className="font-semibold text-emerald-300 hover:text-emerald-200">View post</a></>}
                    </div>
                  ))}
                  {!(entry.destinations || []).length && entry.permalinkUrl && <a href={entry.permalinkUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300 hover:text-emerald-200">View post <ExternalLink className="h-3 w-3" /></a>}
                  <div className="mt-2 flex flex-wrap gap-1.5">{entry.channels.map((channel) => <span key={channel} className="rounded-full bg-white/5 px-2 py-1 text-[9px] text-white/45">{CHANNEL_LABELS[channel] || channel}</span>)}</div>
                </div>
              </div>
              <time className="whitespace-nowrap text-[10px] text-white/40">{formatDate(entry.timestamp)}</time>
            </article>
          );
        })}</div> : <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center"><ScrollText className="h-8 w-8 text-white/20" /><h2 className="mt-4 text-sm font-semibold">No matching activity</h2><p className="mt-2 max-w-md text-xs leading-relaxed text-white/45">Try a different search or filter. Generation, approvals, and Facebook publishing attempts appear here.</p><button type="button" onClick={resetFilters} className="mt-4 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Clear filters</button></div>}
      </section>
      <p className="text-[10px] leading-relaxed text-white/35">Activity is stored with campaign templates in this browser. Publishing entries show successful posts and failed attempts, including the selected Facebook Page and Meta post ID when available.</p>
    </main>
  );
}
