import React, { useMemo, useState } from 'react';
import { CheckCircle2, CircleAlert, Clock3, ExternalLink, Film, ScrollText } from 'lucide-react';

const CHANNEL_LABELS = {
  'instagram-reels': 'Instagram Reels',
  'facebook-reels': 'Facebook Reels',
  tiktok: 'TikTok',
  'youtube-shorts': 'YouTube Shorts',
};

function formatDate(value) {
  if (!value) return 'Time unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Time unavailable' : date.toLocaleString();
}

export default function CampaignActivityLog({ templates }) {
  const [filter, setFilter] = useState('all');
  const entries = useMemo(() => templates.flatMap((template) => {
    const events = [];
    const job = template.videoJob;
    if (job?.createdAt) events.push({
      id: `${template.id}-video-${job.createdAt}`,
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
    const approval = template.publishReview;
    if (approval?.status === 'approved' && approval.approvedAt) events.push({
      id: `${template.id}-approved-${approval.approvedAt}`,
      template,
      kind: 'approval',
      title: 'Approved for publishing',
      status: 'approved',
      timestamp: approval.approvedAt,
      channels: approval.channels || job?.channels || [],
      model: job?.model,
      duration: job?.duration,
      resolution: job?.resolution,
      cost: job?.estimatedCostUsd,
    });
    const publishEvents = template.publishEvents?.length ? template.publishEvents : (template.publishResult ? [template.publishResult] : []);
    for (const publish of publishEvents) {
      const isPublished = publish.status === 'published';
      const timestamp = isPublished ? publish.publishedAt : publish.attemptedAt;
      if (!timestamp) continue;
      events.push({
        id: `${template.id}-${publish.id || `published-${timestamp}`}`,
        template,
        kind: 'publish',
        title: isPublished ? 'Published to Facebook Page' : 'Facebook publishing failed',
        status: isPublished ? 'published' : 'failed',
        timestamp,
        channels: ['facebook-reels'],
        pageName: publish.pageName,
        postId: publish.postId,
        permalinkUrl: publish.permalinkUrl,
        detail: publish.error,
      });
    }
    return events;
  }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)), [templates]);
  const visible = filter === 'all' ? entries : entries.filter((entry) => entry.status === filter);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 px-6 py-8 sm:px-10">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Workspace activity</p><h1 className="mt-1 text-2xl font-bold">Campaign Logs</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Review generation, approval, and social publishing activity saved with your templates.</p></div><label className="text-xs text-white/55">Show<select value={filter} onChange={(event) => setFilter(event.target.value)} className="ml-2 h-9 rounded-lg border border-white/10 bg-[#262626] px-3 text-xs text-white focus:border-[#10B981] focus:outline-none"><option value="all">All activity</option><option value="completed">Generated</option><option value="failed">Failed</option><option value="approved">Approved</option><option value="published">Published</option><option value="generating">In progress</option></select></label></header>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#262626] shadow-lg"><div className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div className="flex items-center gap-2 text-sm font-semibold"><ScrollText className="h-4 w-4 text-[#10B981]" />Activity history</div><span className="text-[10px] text-white/40">{visible.length} {visible.length === 1 ? 'event' : 'events'}</span></div>
        {visible.length ? <div className="divide-y divide-white/5">{visible.map((entry) => {
          const approved = entry.status === 'approved' || entry.status === 'published';
          const failed = entry.status === 'failed';
          const Icon = approved ? CheckCircle2 : failed ? CircleAlert : entry.kind === 'generation' ? Film : Clock3;
          return <article key={entry.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center"><div className="flex min-w-0 items-start gap-3"><div className={`mt-0.5 rounded-lg border p-2 ${approved ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-300' : failed ? 'border-rose-400/20 bg-rose-400/5 text-rose-300' : 'border-white/10 bg-white/5 text-[#10B981]'}`}><Icon className="h-4 w-4" /></div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-xs font-semibold">{entry.title}</h2><span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] uppercase tracking-wide text-white/45">{entry.status}</span></div><p className="mt-1 truncate text-xs text-white/60">{entry.template.code} · {entry.template.title}{entry.pageName ? ` · ${entry.pageName}` : ''}</p><p className="mt-1 text-[10px] text-white/40">{[entry.model, entry.duration && `${entry.duration}s`, entry.resolution].filter(Boolean).join(' · ') || 'Campaign activity'}{Number.isFinite(entry.cost) ? ` · est. $${entry.cost.toFixed(2)}` : ''}{entry.postId ? ` · post ${entry.postId}` : ''}</p>{entry.detail && <p className="mt-1 text-[10px] text-rose-200/70">{entry.detail}</p>}{entry.permalinkUrl && <a href={entry.permalinkUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300 hover:text-emerald-200">View post <ExternalLink className="h-3 w-3" /></a>}<div className="mt-2 flex flex-wrap gap-1.5">{entry.channels.map((channel) => <span key={channel} className="rounded-full bg-white/5 px-2 py-1 text-[9px] text-white/45">{CHANNEL_LABELS[channel] || channel}</span>)}</div></div></div><time className="whitespace-nowrap text-[10px] text-white/40">{formatDate(entry.timestamp)}</time></article>;
        })}</div> : <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center"><ScrollText className="h-8 w-8 text-white/20" /><h2 className="mt-4 text-sm font-semibold">No matching activity yet</h2><p className="mt-2 max-w-md text-xs leading-relaxed text-white/45">Generated clips and campaign approvals will appear here automatically. Social publishing events will be added when publishing is connected.</p></div>}
      </section>
      <p className="text-[10px] leading-relaxed text-white/35">Activity is stored with campaign templates in this browser. Publishing entries show successful posts and failed attempts, including the selected Facebook Page and Meta post ID when available.</p>
    </main>
  );
}
