import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, LoaderCircle, RefreshCw } from 'lucide-react';

function formatCount(value) {
  return Number.isFinite(Number(value)) ? new Intl.NumberFormat().format(Number(value)) : '—';
}

function engagement(metrics) {
  return (metrics?.reactions || 0) + (metrics?.comments || 0) + (metrics?.shares || 0);
}

function isFacebookReference(reference) {
  try {
    const host = new URL(reference.url).hostname.toLowerCase().replace(/^(www|m)\./, '');
    return host === 'facebook.com' || host.endsWith('.facebook.com');
  } catch { return false; }
}

function publishedPostsForTemplate(template, platform = 'facebook') {
  const events = Array.isArray(template.publishEvents) && template.publishEvents.length
    ? template.publishEvents
    : template.publishResult ? [template.publishResult] : [];
  return events.flatMap((event) => {
    if (!['published', 'partial'].includes(event?.status)) return [];
    const destinations = Array.isArray(event.destinations) && event.destinations.length
      ? event.destinations
      : [{ platform: 'facebook', status: event.status, postId: event.postId, pageId: event.pageId, pageName: event.pageName, permalinkUrl: event.permalinkUrl }];
    const acceptedPlatforms = platform === 'youtube' ? ['youtube'] : ['facebook', 'facebook-reels', 'facebook-image'];
    return destinations.filter((destination) => destination.status === 'published' && destination.postId && acceptedPlatforms.includes(destination.platform || 'facebook')).map((destination) => ({
      id: `${event.id || event.publishedAt}-${destination.postId}`,
      postId: String(destination.postId),
      pageId: String(destination.pageId || event.pageId || template.publishPageId || ''),
      platform: destination.platform || 'facebook',
      permalinkUrl: destination.permalinkUrl || event.permalinkUrl || '',
      publishedAt: destination.publishedAt || event.publishedAt || event.attemptedAt || '',
      mediaType: event.mediaType || (destination.platform === 'facebook-image' ? 'image' : 'video'),
      caption: event.caption || template.postCaption || template.ideaBoard?.script || template.imageSettings?.prompt || template.videoSettings?.visualPrompt || '',
      inspirationReferences: Array.isArray(event.inspirationReferences) ? event.inspirationReferences : [],
    }));
  }).sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)).slice(0, 12);
}

function ViewBars({ posts }) {
  const chartPosts = [...posts].filter((post) => post.metrics?.views != null).sort((a, b) => new Date(a.publishedAt || 0) - new Date(b.publishedAt || 0));
  if (!chartPosts.length) return <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-white/40">No view counts are available for these posts yet.</p>;
  const max = Math.max(1, ...chartPosts.map((post) => post.metrics.views));
  const chartWidth = Math.max(520, chartPosts.length * 72);
  const includesCompetitors = chartPosts.some((post) => post.chartSource === 'competitor');
  return <div className="overflow-x-auto rounded-xl border border-white/5 bg-[#1F1F1F] p-3"><svg role="img" aria-label="Views per campaign and competitor post by publication date" viewBox={`0 0 ${chartWidth} 190`} className="h-48 min-w-full" style={{ minWidth: `${chartWidth}px` }}>
    {[0, 1, 2, 3].map((line) => { const y = 145 - line * 42; return <g key={line}><line x1="44" x2={chartWidth - 10} y1={y} y2={y} stroke="rgba(255,255,255,.08)" /><text x="38" y={y + 3} textAnchor="end" fill="rgba(255,255,255,.35)" fontSize="9">{formatCount(Math.round(max * line / 3))}</text></g>; })}
    {chartPosts.map((post, index) => { const slot = (chartWidth - 60) / chartPosts.length; const height = Math.max(2, (post.metrics.views / max) * 126); const x = 50 + index * slot + slot * .18; const width = Math.max(12, slot * .58); const date = post.publishedAt && Number.isFinite(new Date(post.publishedAt).getTime()) ? new Date(post.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : `Post ${index + 1}`; const source = post.chartSource === 'competitor' ? (post.sourceReferenceName || post.pageName || 'Competitor') : 'Your campaign'; return <g key={post.id}><title>{`${source} · ${date}: ${formatCount(post.metrics.views)} views · ${formatCount(engagement(post.metrics))} interactions`}</title><rect x={x} y={145 - height} width={width} height={height} rx="4" fill={post.chartSource === 'competitor' ? '#FFD34D' : '#10B981'} opacity=".85" /><text x={x + width / 2} y="165" textAnchor="middle" fill="rgba(255,255,255,.48)" fontSize="8">{date}</text>{includesCompetitors && <text x={x + width / 2} y="178" textAnchor="middle" fill={post.chartSource === 'competitor' ? '#FFD34D' : '#6EE7B7'} fontSize="7">{post.chartSource === 'competitor' ? 'Peer' : 'You'}</text>}</g>; })}
  </svg><div className="mt-1 flex flex-wrap items-center justify-between gap-2"><p className="text-[9px] text-white/35">Up to 12 recent posts · hover a bar for its views and interactions</p>{includesCompetitors && <div className="flex items-center gap-3 text-[9px] text-white/45"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#10B981]" />Your campaign</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#FFD34D]" />Competitors</span></div>}</div></div>;
}

export default function InsightsDashboard({ template, onReconnect, onUseCompetitorBaseline }) {
  const [campaignPlatform, setCampaignPlatform] = useState('facebook');
  const [pages, setPages] = useState([]);
  const [selectedPageId, setSelectedPageId] = useState(String(template.publishPageId || ''));
  const [ownMetrics, setOwnMetrics] = useState({});
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaError, setMetaError] = useState('');
  const [metaUpdatedAt, setMetaUpdatedAt] = useState('');
  const [youtubeStatus, setYoutubeStatus] = useState({ connected: false, configured: false });
  const [refreshKey, setRefreshKey] = useState(0);
  const [apifyStatus, setApifyStatus] = useState({ configured: false });
  const [competitorPosts, setCompetitorPosts] = useState([]);
  const [competitorLoading, setCompetitorLoading] = useState(false);
  const [competitorError, setCompetitorError] = useState('');
  const [competitorNotice, setCompetitorNotice] = useState('');
  const [competitorUpdatedAt, setCompetitorUpdatedAt] = useState('');
  const [competitorChartSelection, setCompetitorChartSelection] = useState('off');
  const postsFromCampaign = useMemo(() => publishedPostsForTemplate(template, campaignPlatform).filter((post) => campaignPlatform === 'youtube' || !selectedPageId || !post.pageId || post.pageId === selectedPageId), [template, selectedPageId, campaignPlatform]);
  const activeInspirations = (template.inspirationReferences || []).filter((reference) => reference.included !== false);
  const facebookInspirations = activeInspirations.filter(isFacebookReference);

  useEffect(() => {
    fetch('/api/meta/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => {
      const connectedPages = result?.pages || [];
      setPages(connectedPages);
      setSelectedPageId((current) => String(connectedPages.find((page) => String(page.id) === String(template.publishPageId))?.id || connectedPages.find((page) => String(page.id) === current)?.id || connectedPages[0]?.id || ''));
    }).catch(() => {});
    fetch('/api/apify/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => result && setApifyStatus(result)).catch(() => {});
    fetch('/api/youtube/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => result && setYoutubeStatus(result)).catch(() => {});
  }, [template.publishPageId]);

  useEffect(() => {
    if (campaignPlatform !== 'facebook' || !selectedPageId || !postsFromCampaign.length) { if (campaignPlatform === 'facebook') setOwnMetrics({}); setMetaLoading(false); return undefined; }
    let cancelled = false;
    setMetaLoading(true); setMetaError('');
    fetch(`/api/meta/insights?pageId=${encodeURIComponent(selectedPageId)}&postIds=${encodeURIComponent(postsFromCampaign.map((post) => post.postId).join(','))}`, { cache: 'no-store' })
      .then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not load campaign post insights.'); return result; })
      .then((result) => { if (!cancelled) { setOwnMetrics(Object.fromEntries((result.posts || []).map((post) => [post.postId, post]))); setMetaUpdatedAt(result.fetchedAt || new Date().toISOString()); } })
      .catch((error) => { if (!cancelled) setMetaError(error.message || 'Could not load campaign post insights.'); })
      .finally(() => { if (!cancelled) setMetaLoading(false); });
    return () => { cancelled = true; };
  }, [selectedPageId, postsFromCampaign, refreshKey, campaignPlatform]);

  useEffect(() => {
    if (campaignPlatform !== 'youtube' || !youtubeStatus.connected || !postsFromCampaign.length) { if (campaignPlatform === 'youtube') setOwnMetrics({}); setMetaLoading(false); return undefined; }
    let cancelled = false;
    setMetaLoading(true); setMetaError('');
    fetch(`/api/youtube/insights?videoIds=${encodeURIComponent(postsFromCampaign.map((post) => post.postId).join(','))}`, { cache: 'no-store' })
      .then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not load YouTube video statistics.'); return result; })
      .then((result) => { if (!cancelled) { setOwnMetrics(Object.fromEntries((result.videos || []).map((video) => [video.videoId, { postId: video.videoId, views: video.views, reactions: video.likes, comments: video.comments, shares: 0 }]))); setMetaUpdatedAt(result.fetchedAt || new Date().toISOString()); } })
      .catch((error) => { if (!cancelled) setMetaError(error.message || 'Could not load YouTube video statistics.'); })
      .finally(() => { if (!cancelled) setMetaLoading(false); });
    return () => { cancelled = true; };
  }, [campaignPlatform, youtubeStatus.connected, postsFromCampaign, refreshKey]);

  const campaignPosts = postsFromCampaign.map((post) => ({ ...post, metrics: ownMetrics[post.postId] })).sort((a, b) => (b.metrics?.views ?? -1) - (a.metrics?.views ?? -1) || engagement(b.metrics) - engagement(a.metrics));
  const competitorChartOptions = [...new Map(competitorPosts.filter((post) => post.views != null).map((post) => [post.sourceReferenceId || post.sourceReferenceName || post.pageName, post.sourceReferenceName || post.pageName || 'Competitor'])).entries()];
  const effectiveCompetitorSelection = competitorChartSelection === 'all' || competitorChartOptions.some(([id]) => id === competitorChartSelection) ? competitorChartSelection : 'off';
  const chartPosts = [
    ...campaignPosts.filter((post) => post.metrics?.views != null).map((post) => ({ ...post, chartSource: 'campaign' })),
    ...(campaignPlatform === 'facebook' && effectiveCompetitorSelection !== 'off' ? competitorPosts.filter((post) => post.views != null && (effectiveCompetitorSelection === 'all' || (post.sourceReferenceId || post.sourceReferenceName || post.pageName) === effectiveCompetitorSelection) && (!selectedPageId || String(post.pageId || '') !== String(selectedPageId))).map((post) => ({ ...post, id: `competitor-${post.sourceReferenceId}-${post.id}`, metrics: { views: post.views, reactions: post.reactions, comments: post.comments, shares: post.shares }, chartSource: 'competitor' })) : []),
  ];
  const measuredCampaignPosts = campaignPosts.filter((post) => post.metrics?.views != null);
  const campaignVideos = campaignPosts.filter((post) => post.mediaType === 'video');
  const campaignTotals = campaignPosts.reduce((sum, post) => {
    const metrics = post.metrics || {};
    sum.views += metrics.views || 0; sum.reactions += metrics.reactions || 0; sum.comments += metrics.comments || 0; sum.shares += metrics.shares || 0;
    return sum;
  }, { views: 0, reactions: 0, comments: 0, shares: 0 });
  const campaignEngagement = campaignTotals.reactions + campaignTotals.comments + campaignTotals.shares;
  const campaignEngagementRate = campaignTotals.views ? (campaignEngagement / campaignTotals.views) * 100 : null;
  const campaignBestPost = campaignPosts[0] || null;
  const campaignHashtags = campaignPosts.flatMap((post) => (post.caption || '').match(/#[\p{L}\p{N}_]+/gu) || []).reduce((map, tag) => map.set(tag.toLowerCase(), (map.get(tag.toLowerCase()) || 0) + 1), new Map());
  const rankedCampaignHashtags = [...campaignHashtags].map(([tag, count]) => {
    const taggedPosts = campaignPosts.filter((post) => (post.caption || '').toLowerCase().includes(tag));
    const measured = taggedPosts.filter((post) => post.metrics?.views != null);
    return { tag, count, averageViews: measured.length ? measured.reduce((sum, post) => sum + post.metrics.views, 0) / measured.length : null };
  }).sort((a, b) => (b.averageViews ?? -1) - (a.averageViews ?? -1) || b.count - a.count).slice(0, 8);
  const publishTimeSlots = new Map();
  measuredCampaignPosts.forEach((post) => {
    const date = new Date(post.publishedAt);
    if (!post.publishedAt || !Number.isFinite(date.getTime())) return;
    const period = date.getHours() < 12 ? 'Morning' : date.getHours() < 17 ? 'Afternoon' : date.getHours() < 21 ? 'Evening' : 'Late night';
    const key = `${date.toLocaleDateString(undefined, { weekday: 'long' })} · ${period}`;
    const slot = publishTimeSlots.get(key) || { key, views: 0, count: 0 };
    slot.views += post.metrics.views; slot.count += 1; publishTimeSlots.set(key, slot);
  });
  const bestPublishTime = [...publishTimeSlots.values()].sort((a, b) => b.views / b.count - a.views / a.count)[0] || null;

  const fetchCompetitorPosts = async () => {
    setCompetitorLoading(true); setCompetitorError(''); setCompetitorNotice('');
    try {
      const response = await fetch('/api/apify/competitor-posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ references: facebookInspirations.map(({ id, label, url }) => ({ id, label, url })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load inspiration posts.');
      setCompetitorPosts(result.posts || []); setCompetitorUpdatedAt(result.fetchedAt || new Date().toISOString());
      setCompetitorNotice([...(result.cached ? ['Using a recent cached scrape; no new Apify run was started.'] : []), ...(result.unsupportedReferences || []).map((reference) => `${reference.label}: ${reference.reason}`), ...(result.omittedReferences || []).map((reference) => `${reference.label}: ${reference.reason}`)].join(' '));
    } catch (error) { setCompetitorError(error.message || 'Could not load inspiration posts.'); }
    finally { setCompetitorLoading(false); }
  };

  const inspirationSummaries = facebookInspirations.map((reference) => {
    const label = reference.label.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const pagePosts = competitorPosts.filter((post) => post.sourceReferenceId === reference.id || (post.sourceReferenceName || post.pageName || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() === label);
    const videos = pagePosts.filter((post) => post.isVideo && post.views != null);
    const averageViews = videos.length ? videos.reduce((sum, post) => sum + post.views, 0) / videos.length : null;
    const averageInteractions = pagePosts.length ? pagePosts.reduce((sum, post) => sum + engagement(post), 0) / pagePosts.length : null;
    const topPost = [...pagePosts].sort((a, b) => (b.views ?? -1) - (a.views ?? -1) || engagement(b) - engagement(a))[0] || null;
    return { reference, posts: pagePosts, videos, averageViews, averageInteractions, topPost };
  });
  const rankedCompetitors = [...competitorPosts].sort((a, b) => (b.views ?? -1) - (a.views ?? -1) || engagement(b) - engagement(a));
  const selectedPage = pages.find((page) => String(page.id) === String(selectedPageId));

  const renderCampaignPost = (post, index) => <article key={post.id} className="grid gap-3 rounded-xl border border-white/5 bg-[#1F1F1F] p-3 sm:grid-cols-[32px_minmax(0,1fr)_auto] sm:items-center"><span className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${index === 0 ? 'bg-[#ffd34d]/15 text-[#ffd34d]' : 'bg-white/5 text-white/55'}`}>{index + 1}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-white/10 px-2 py-0.5 text-[8px] uppercase text-white/45">{post.mediaType || 'post'}</span><span className="text-[9px] text-white/35">{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : 'Date unavailable'}</span></div><p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[10px] leading-relaxed text-white/65">{post.caption || 'Published campaign post'}</p>{post.permalinkUrl && <a href={post.permalinkUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[9px] text-emerald-300">Open post <ExternalLink className="h-3 w-3" /></a>}</div><div className="flex flex-wrap gap-2 text-[9px] text-white/50 sm:justify-end"><span>{post.metrics?.views == null ? '— views' : `${formatCount(post.metrics.views)} views`}</span><span>{formatCount(engagement(post.metrics))} interactions</span></div></article>;
  const renderCompetitorPost = (post, index) => <article key={`${post.sourceReferenceId}-${post.id}`} className="grid gap-3 rounded-xl border border-white/5 bg-[#1F1F1F] p-3 sm:grid-cols-[32px_minmax(0,1fr)_auto] sm:items-center"><span className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${index === 0 ? 'bg-[#ffd34d]/15 text-[#ffd34d]' : 'bg-white/5 text-white/55'}`}>{index + 1}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="truncate text-[10px] font-semibold text-white/70">{post.sourceReferenceName || post.pageName}</span><span className="rounded-full border border-white/10 px-2 py-0.5 text-[8px] uppercase text-white/45">{post.isVideo ? 'video' : 'post'}</span>{post.publishedAt && <span className="text-[9px] text-white/35">{new Date(post.publishedAt).toLocaleDateString()}</span>}</div><p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[10px] leading-relaxed text-white/60">{post.caption || 'No public caption returned.'}</p><div className="mt-2 flex flex-wrap items-center gap-3">{post.postUrl && <a href={post.postUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[9px] text-emerald-300">Open post <ExternalLink className="h-3 w-3" /></a>}{onUseCompetitorBaseline && <button type="button" onClick={() => onUseCompetitorBaseline(post)} className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/20 bg-[#10B981]/5 px-2 py-1 text-[9px] font-semibold text-emerald-100 hover:bg-[#10B981]/10">Use as baseline <ArrowRight className="h-3 w-3" /></button>}</div></div><div className="flex flex-wrap gap-2 text-[9px] text-white/50 sm:justify-end"><span>{post.views == null ? '— views' : `${formatCount(post.views)} views`}</span><span>{formatCount(engagement(post))} interactions</span></div></article>;

  return <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:px-10">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Campaign performance · {template.code}</p><h1 className="mt-1 text-2xl font-bold">Insights</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Review your Facebook and YouTube campaign performance. Apify separately benchmarks public posts from saved competitor Pages.</p></div></header>

    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-sm font-semibold">Your campaign</h2><p className="mt-1 text-xs text-white/45">{campaignPlatform === 'youtube' ? 'Current view, like, and comment counts for project videos on your connected YouTube channel.' : 'Insights for posts published from this project to your connected Facebook Page.'}</p></div><div className="flex flex-wrap gap-2"><select aria-label="Campaign insights platform" value={campaignPlatform} onChange={(event) => { setCampaignPlatform(event.target.value); setMetaError(''); setOwnMetrics({}); }} className="h-9 min-w-32 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white"><option value="facebook">Facebook</option><option value="youtube">YouTube</option></select>{campaignPlatform === 'facebook' && <select aria-label="Facebook Page for campaign insights" value={selectedPageId} onChange={(event) => setSelectedPageId(event.target.value)} disabled={!pages.length} className="h-9 min-w-44 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white disabled:opacity-50"><option value="">{pages.length ? 'Choose a Page' : 'Connect a Page'}</option>{pages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</select>}<button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={metaLoading || !postsFromCampaign.length || (campaignPlatform === 'youtube' && !youtubeStatus.connected) || (campaignPlatform === 'facebook' && !selectedPageId)} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-40">{metaLoading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}Refresh</button></div></div>
      {metaError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300/20 bg-amber-300/[0.04] p-3 text-[10px] text-amber-100/75"><p>{metaError} {campaignPlatform === 'facebook' ? <>Reconnect Facebook and approve <code>read_insights</code> to load view metrics.</> : <>Reconnect YouTube in Social Accounts and approve the requested access.</>}</p><button type="button" onClick={onReconnect} className="rounded-lg border border-amber-200/20 px-3 py-1.5 font-semibold">Social connections</button></div>}
      {campaignPlatform === 'facebook' && !pages.length && <div className="rounded-xl border border-dashed border-white/10 p-7 text-center"><p className="text-xs text-white/55">Connect your Facebook Page once. Your campaign posts and metrics will load here automatically.</p><button type="button" onClick={onReconnect} className="mt-3 rounded-lg bg-[#10B981] px-3 py-2 text-xs font-bold text-[#101719]">Connect Facebook</button></div>}
      {campaignPlatform === 'youtube' && !youtubeStatus.connected && <div className="rounded-xl border border-dashed border-white/10 p-7 text-center"><p className="text-xs text-white/55">Connect YouTube to load current views, likes, and comments for campaign videos published through this project.</p><button type="button" onClick={onReconnect} className="mt-3 rounded-lg bg-[#10B981] px-3 py-2 text-xs font-bold text-[#101719]">Social connections</button></div>}
      {(campaignPlatform === 'youtube' ? youtubeStatus.connected : Boolean(selectedPageId)) && !postsFromCampaign.length && <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-white/40">No {campaignPlatform === 'youtube' ? 'YouTube videos' : `posts for ${selectedPage?.name || 'this Page'}`} published from this project yet. Posts published through the project will appear here.</p>}
      {postsFromCampaign.length > 0 && <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[['Posts tracked', postsFromCampaign.length], ['Views', formatCount(campaignTotals.views)], ['Reactions', formatCount(campaignTotals.reactions)], ['Comments + shares', formatCount(campaignTotals.comments + campaignTotals.shares)], ['Engagement rate', campaignEngagementRate == null ? '—' : `${campaignEngagementRate.toFixed(1)}%`], ['Best posting window', bestPublishTime ? `${bestPublishTime.key}` : '—']].map(([label, value]) => <article key={label} className="rounded-xl border border-white/5 bg-[#1F1F1F] p-3"><p className="text-[9px] font-semibold uppercase tracking-wide text-white/40">{label}</p><p className="mt-2 text-lg font-bold text-white/80">{value}</p>{label === 'Best posting window' && bestPublishTime && <p className="mt-1 text-[8px] text-white/35">{formatCount(Math.round(bestPublishTime.views / bestPublishTime.count))} avg views · {bestPublishTime.count} posts</p>}</article>)}</div>
        <div><div className="mb-2 flex flex-wrap items-center justify-between gap-3"><h3 className="text-xs font-semibold text-white/75">Views by post</h3>{campaignPlatform === 'facebook' && <label className="inline-flex items-center gap-2 text-[10px] text-white/50">Compare views<select aria-label="Choose competitor posts to compare" value={effectiveCompetitorSelection} disabled={!competitorChartOptions.length} onChange={(event) => setCompetitorChartSelection(event.target.value)} className="h-8 rounded-lg border border-white/10 bg-[#1F1F1F] px-2 text-[10px] text-white focus:border-[#10B981] focus:outline-none disabled:opacity-40"><option value="off">Your campaign only</option><option value="all">Your campaign + all competitors</option>{competitorChartOptions.map(([id, name]) => <option key={id} value={id}>Your campaign + {name}</option>)}</select>{!competitorChartOptions.length && <span className="text-white/30">(fetch competitor posts first)</span>}</label>}</div>{metaLoading && !Object.keys(ownMetrics).length && !chartPosts.length ? <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-white/40">Loading your {campaignPlatform} metrics…</p> : <ViewBars posts={chartPosts} />}</div>
        <div className="grid gap-3 lg:grid-cols-2"><article className="space-y-3 rounded-xl border border-white/5 bg-[#1F1F1F] p-4"><div><h3 className="text-xs font-semibold text-white/75">Your top videos</h3><p className="mt-1 text-[9px] text-white/40">Ranked by Meta views, with engagement as the tie-breaker.</p></div>{campaignVideos.length ? <div className="space-y-2">{campaignVideos.map((post, index) => renderCampaignPost(post, index))}</div> : <p className="text-xs text-white/40">No project videos have been published to this Page yet.</p>}</article>
          <article className="space-y-3 rounded-xl border border-white/5 bg-[#1F1F1F] p-4"><div><h3 className="text-xs font-semibold text-white/75">Topics in your strongest captions</h3><p className="mt-1 text-[9px] text-white/40">Hashtags ranked by average views across your measured project posts.</p></div>{rankedCampaignHashtags.length ? <div className="space-y-2">{rankedCampaignHashtags.map(({ tag, count, averageViews }) => <div key={tag} className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.03] px-3 py-2"><div><p className="text-[10px] font-semibold text-emerald-200">{tag}</p><p className="text-[8px] text-white/35">Used on {count} post{count === 1 ? '' : 's'}</p></div><p className="text-[10px] text-white/60">{averageViews == null ? 'No view data' : `${formatCount(Math.round(averageViews))} avg views`}</p></div>)}</div> : <p className="text-xs text-white/40">No hashtags were found in your published campaign captions.</p>}</article></div>
        {metaUpdatedAt && <p className="text-[9px] text-white/35">{campaignPlatform === 'youtube' ? 'YouTube video statistics' : 'Meta metrics'} refreshed {new Date(metaUpdatedAt).toLocaleString()} · Up to 12 recent project posts</p>}
      </>}
      <p className="text-[10px] leading-relaxed text-white/35">{campaignPlatform === 'youtube' ? 'YouTube video statistics reflect current view, like, and comment counts for videos published through this project; historical daily views and watch time require the separate YouTube Analytics API.' : 'This view uses Meta Insights for campaign posts recorded by this project. Posts published elsewhere won’t appear unless you publish them through this project; showing the full Page feed requires additional Meta access.'}</p>
    </section>

    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-sm font-semibold">Competitor inspiration</h2><p className="mt-1 text-xs text-white/45">Apify scrapes recent public posts from the Facebook Pages saved in Inspiration Tracker.</p></div><button type="button" onClick={fetchCompetitorPosts} disabled={!apifyStatus.configured || !facebookInspirations.length || competitorLoading} title={!apifyStatus.configured ? 'Add APIFY_API_TOKEN to .env.local and restart Vite' : !facebookInspirations.length ? 'Add an active Facebook Page link to Inspiration Tracker' : undefined} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40">{competitorLoading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}{competitorPosts.length ? 'Refresh competitor posts' : 'Fetch competitor posts'}</button></div>
      {!apifyStatus.configured && <p role="status" className="rounded-lg border border-amber-300/15 bg-amber-300/[0.04] p-3 text-[10px] text-amber-100/70">Add <code>APIFY_API_TOKEN</code> to <code>.env.local</code> and restart Vite to enable competitor scraping.</p>}
      {apifyStatus.configured && !facebookInspirations.length && <p className="rounded-lg border border-white/5 bg-[#1F1F1F] p-3 text-[10px] text-white/45">Add active public Facebook Page links in Inspiration Tracker. This scraper cannot fetch X, Instagram, or websites.</p>}
      {competitorError && <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[0.04] p-3 text-[10px] text-rose-100/75">{competitorError}</p>}{competitorNotice && <p role="status" className="rounded-lg border border-white/5 bg-[#1F1F1F] p-3 text-[10px] text-white/50">{competitorNotice}</p>}
      {competitorUpdatedAt && <p className="text-[9px] text-white/35">Scraped {new Date(competitorUpdatedAt).toLocaleString()} · {competitorPosts.length} posts returned</p>}
      {competitorUpdatedAt && !competitorPosts.length && <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-white/40">Apify returned no public posts for these references.</p>}
      {inspirationSummaries.length > 0 && <div className="grid gap-3 md:grid-cols-2">{inspirationSummaries.map(({ reference, posts: pagePosts, videos, averageViews, averageInteractions, topPost }) => <article key={reference.id} className="space-y-3 rounded-xl border border-white/5 bg-[#1F1F1F] p-4"><div className="flex items-start justify-between gap-2"><div><p className="text-xs font-semibold text-white/80">{reference.label}</p><a href={reference.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[9px] text-emerald-300">Open Page <ExternalLink className="h-3 w-3" /></a></div><span className="rounded-full border border-white/10 px-2 py-1 text-[9px] text-white/50">{pagePosts.length} posts</span></div><div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-white/[0.03] p-2"><p className="text-[8px] uppercase text-white/40">Avg video views</p><p className="mt-1 text-sm font-bold text-white/80">{averageViews == null ? '—' : formatCount(Math.round(averageViews))}</p><p className="text-[8px] text-white/35">{videos.length} measured videos</p></div><div className="rounded-lg bg-white/[0.03] p-2"><p className="text-[8px] uppercase text-white/40">Avg interactions</p><p className="mt-1 text-sm font-bold text-white/80">{averageInteractions == null ? '—' : formatCount(Math.round(averageInteractions))}</p></div></div>{topPost ? <div className="border-t border-white/5 pt-3"><p className="text-[9px] font-semibold uppercase tracking-wide text-[#ffd34d]">Top post to study · {topPost.views == null ? 'views unavailable' : `${formatCount(topPost.views)} views`}</p><p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[10px] leading-relaxed text-white/60">{topPost.caption || 'No public caption returned.'}</p>{topPost.postUrl && <a href={topPost.postUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[9px] text-emerald-300">Study this post <ExternalLink className="h-3 w-3" /></a>}</div> : <p className="border-t border-white/5 pt-3 text-[10px] text-white/40">Fetch posts to load this Page’s results.</p>}</article>)}</div>}
      {rankedCompetitors.length > 0 && <div className="space-y-2">{rankedCompetitors.slice(0, 10).map((post, index) => renderCompetitorPost(post, index))}</div>}
      {competitorUpdatedAt && <p className="text-[9px] text-white/35">Up to 5 competitor Pages and 10 posts per Page · Apify usage charges may apply · cached for 10 minutes</p>}
    </section>
  </main>;
}
