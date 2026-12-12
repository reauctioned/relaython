import React, { useEffect, useMemo, useState } from 'react';
import { Award, BarChart3, ExternalLink, Eye, Heart, LoaderCircle, MessageCircle, RefreshCw, Share2, TrendingUp } from 'lucide-react';

function publishedPostsForTemplate(template) {
  const events = Array.isArray(template.publishEvents) && template.publishEvents.length
    ? template.publishEvents
    : template.publishResult ? [template.publishResult] : [];
  return events.flatMap((event) => {
    if (!['published', 'partial'].includes(event?.status)) return [];
    const destinations = Array.isArray(event.destinations) && event.destinations.length
      ? event.destinations
      : [{ platform: 'facebook', status: event.status, postId: event.postId, pageId: event.pageId, pageName: event.pageName, permalinkUrl: event.permalinkUrl }];
    return destinations.filter((destination) => destination.status === 'published' && destination.postId && ['facebook', 'facebook-reels', 'facebook-image'].includes(destination.platform || 'facebook')).map((destination) => ({
      id: `${event.id || event.publishedAt}-${destination.postId}`,
      postId: String(destination.postId),
      pageId: String(destination.pageId || event.pageId || template.publishPageId || ''),
      pageName: destination.accountName || destination.pageName || event.pageName || 'Facebook Page',
      permalinkUrl: destination.permalinkUrl || event.permalinkUrl || '',
      publishedAt: destination.publishedAt || event.publishedAt || event.attemptedAt || '',
      mediaType: event.mediaType || (destination.platform === 'facebook-image' ? 'image' : 'video'),
      title: event.title || template.title,
      caption: event.caption || template.postCaption || template.ideaBoard?.script || template.imageSettings?.prompt || template.videoSettings?.visualPrompt || '',
      inspirationReferences: Array.isArray(event.inspirationReferences) ? event.inspirationReferences : [],
      trendKeywords: Array.isArray(event.trendKeywords) ? event.trendKeywords : [],
    }));
  }).sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)).slice(0, 12);
}

function formatCount(value) {
  return Number.isFinite(Number(value)) ? new Intl.NumberFormat().format(Number(value)) : '—';
}

function getEngagement(metrics) {
  return (metrics?.reactions || 0) + (metrics?.comments || 0) + (metrics?.shares || 0);
}

function isFacebookReference(reference) {
  try {
    const host = new URL(reference.url).hostname.toLowerCase().replace(/^(www|m)\./, '');
    return host === 'facebook.com' || host.endsWith('.facebook.com');
  } catch { return false; }
}

const ELEMENT_LABELS = {
  'visual-style': 'Visual style', colors: 'Colors', composition: 'Composition', typography: 'Typography',
  tone: 'Tone', pacing: 'Pacing', storytelling: 'Storytelling', concept: 'Campaign concept',
};

export default function InsightsDashboard({ template, onReconnect }) {
  const [pages, setPages] = useState([]);
  const [selectedPageId, setSelectedPageId] = useState(template.publishPageId || '');
  const [metricsByPost, setMetricsByPost] = useState({});
  const [loading, setLoading] = useState(false);
  const [refreshError, setRefreshError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [apifyStatus, setApifyStatus] = useState({ configured: false });
  const [competitorPosts, setCompetitorPosts] = useState([]);
  const [competitorLoading, setCompetitorLoading] = useState(false);
  const [competitorError, setCompetitorError] = useState('');
  const [competitorNotice, setCompetitorNotice] = useState('');
  const [competitorUpdatedAt, setCompetitorUpdatedAt] = useState('');
  const posts = useMemo(() => publishedPostsForTemplate(template).filter((post) => !selectedPageId || !post.pageId || post.pageId === selectedPageId), [template, selectedPageId]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/meta/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => {
      if (cancelled) return;
      const connectedPages = result?.pages || [];
      setPages(connectedPages);
      setSelectedPageId((current) => connectedPages.some((page) => page.id === current) ? current : connectedPages.some((page) => page.id === template.publishPageId) ? template.publishPageId : connectedPages[0]?.id || '');
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [template.publishPageId]);

  useEffect(() => {
    fetch('/api/apify/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => result && setApifyStatus(result)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedPageId || !posts.length) { setMetricsByPost({}); setLoading(false); return undefined; }
    let cancelled = false;
    setLoading(true);
    setRefreshError('');
    fetch(`/api/meta/insights?pageId=${encodeURIComponent(selectedPageId)}&postIds=${encodeURIComponent(posts.slice(0, 12).map((post) => post.postId).join(','))}`, { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load Facebook insights.');
        return result;
      })
      .then((result) => {
        if (cancelled) return;
        setMetricsByPost(Object.fromEntries((result.posts || []).map((post) => [post.postId, post])));
        setLastUpdated(result.fetchedAt || new Date().toISOString());
      })
      .catch((error) => { if (!cancelled) setRefreshError(error.message || 'Could not load post insights.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedPageId, posts, refreshKey]);

  const totals = useMemo(() => posts.reduce((sum, post) => {
    const metrics = metricsByPost[post.postId];
    sum.views += metrics?.views || 0;
    sum.reactions += metrics?.reactions || 0;
    sum.comments += metrics?.comments || 0;
    sum.shares += metrics?.shares || 0;
    sum.posts += 1;
    return sum;
  }, { views: 0, reactions: 0, comments: 0, shares: 0, posts: 0 }), [posts, metricsByPost]);
  const totalEngagement = totals.reactions + totals.comments + totals.shares;
  const engagementRate = totals.views ? (totalEngagement / totals.views) * 100 : null;
  const selectedPage = pages.find((page) => page.id === selectedPageId);
  const hasMissingViews = posts.some((post) => metricsByPost[post.postId] && metricsByPost[post.postId].views == null);
  const videoRanking = useMemo(() => posts.filter((post) => post.mediaType === 'video').map((post) => ({ ...post, metrics: metricsByPost[post.postId] }))
    .sort((a, b) => (b.metrics?.views ?? -1) - (a.metrics?.views ?? -1) || getEngagement(b.metrics) - getEngagement(a.metrics)), [posts, metricsByPost]);
  const rankedWithViews = videoRanking.filter((post) => post.metrics?.views != null);
  const maxViews = Math.max(1, ...rankedWithViews.map((post) => post.metrics.views));
  const activeInspirations = (template.inspirationReferences || []).filter((reference) => reference.included !== false);
  const facebookInspirations = activeInspirations.filter(isFacebookReference);
  const inspirationPerformance = activeInspirations.map((reference) => {
    const influencedPosts = posts.filter((post) => post.inspirationReferences.some((saved) => saved.id === reference.id));
    const measured = influencedPosts.filter((post) => metricsByPost[post.postId]?.views != null);
    const averageViews = measured.length ? measured.reduce((sum, post) => sum + metricsByPost[post.postId].views, 0) / measured.length : null;
    return { reference, postCount: influencedPosts.length, measuredCount: measured.length, averageViews };
  });
  const hasReferenceSnapshots = posts.some((post) => post.inspirationReferences.length > 0);
  const measuredOwnVideoViews = posts.filter((post) => post.mediaType === 'video' && metricsByPost[post.postId]?.views != null).map((post) => metricsByPost[post.postId].views);
  const ownAverageVideoViews = measuredOwnVideoViews.length ? measuredOwnVideoViews.reduce((sum, views) => sum + views, 0) / measuredOwnVideoViews.length : null;
  const measuredCompetitorVideoViews = competitorPosts.filter((post) => post.isVideo && post.views != null).map((post) => post.views);
  const competitorAverageVideoViews = measuredCompetitorVideoViews.length ? measuredCompetitorVideoViews.reduce((sum, views) => sum + views, 0) / measuredCompetitorVideoViews.length : null;
  const competitorReferenceSummaries = facebookInspirations.map((reference) => {
    const normalizedLabel = reference.label.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const referencePosts = competitorPosts.filter((post) => post.sourceReferenceId === reference.id
      || (post.sourceReferenceName || post.pageName || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() === normalizedLabel);
    const postsWithViews = referencePosts.filter((post) => post.isVideo && post.views != null);
    const averageVideoViews = postsWithViews.length ? postsWithViews.reduce((sum, post) => sum + post.views, 0) / postsWithViews.length : null;
    const averageEngagement = referencePosts.length ? referencePosts.reduce((sum, post) => sum + getEngagement(post), 0) / referencePosts.length : null;
    const topPost = [...referencePosts].sort((a, b) => (b.views ?? -1) - (a.views ?? -1) || getEngagement(b) - getEngagement(a))[0] || null;
    return { reference, referencePosts, postsWithViews, averageVideoViews, averageEngagement, topPost };
  });
  const fetchCompetitorPosts = async () => {
    setCompetitorLoading(true);
    setCompetitorError('');
    setCompetitorNotice('');
    try {
      const response = await fetch('/api/apify/competitor-posts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ references: activeInspirations.map(({ id, label, url }) => ({ id, label, url })) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load competitor posts.');
      setCompetitorPosts(result.posts || []);
      setCompetitorUpdatedAt(result.fetchedAt || new Date().toISOString());
      const notices = [
        ...(result.cached ? ['Using a recent cached scrape; no new Apify run was started.'] : []),
        ...(result.unsupportedReferences || []).map((reference) => `${reference.label}: ${reference.reason}`),
        ...(result.omittedReferences || []).map((reference) => `${reference.label}: ${reference.reason}`),
      ];
      setCompetitorNotice(notices.join(' '));
    } catch (error) {
      setCompetitorError(error.message || 'Could not load competitor posts.');
    } finally {
      setCompetitorLoading(false);
    }
  };
  const rankedCompetitorPosts = [...competitorPosts].sort((a, b) => (b.views ?? -1) - (a.views ?? -1) || getEngagement(b) - getEngagement(a));

  return <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:px-10">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Campaign performance · {template.code}</p><h1 className="mt-1 text-2xl font-bold">Insights</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Track video views, find your strongest posts, and see how saved inspiration relates to your own campaign performance.</p></div><button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading || !selectedPageId} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#262626] px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40">{loading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}Refresh insights</button></header>

    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#262626] p-4"><div><p className="text-xs font-semibold text-white/80">Facebook Page</p><p className="mt-1 text-[10px] text-white/40">Showing up to the latest 12 posts published by this template; metrics refresh from Meta when requested.</p></div><select aria-label="Facebook Page for insights" value={selectedPageId} onChange={(event) => setSelectedPageId(event.target.value)} disabled={!pages.length} className="h-10 min-w-52 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white disabled:opacity-50"><option value="">{pages.length ? 'Choose a Page' : 'Connect a Facebook Page'}</option>{pages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</select></section>

    {refreshError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-xs leading-relaxed text-amber-100/80"><p>{refreshError}{/read_insights|permission|insight/i.test(refreshError) && <> Reconnect Facebook and approve the <code>read_insights</code> permission to load view metrics.</>}</p><button type="button" onClick={onReconnect} className="rounded-lg border border-amber-200/20 px-3 py-1.5 text-[10px] font-semibold text-amber-50 hover:bg-amber-100/5">Open Social Connections</button></div>}
    {hasMissingViews && !refreshError && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3"><p className="text-[10px] text-amber-100/75">Meta returned engagement counts, but view metrics are unavailable for some posts. Reconnect to grant <code>read_insights</code>.</p><button type="button" onClick={onReconnect} className="rounded-lg border border-amber-200/20 px-3 py-1.5 text-[10px] font-semibold text-amber-50 hover:bg-amber-100/5">Reconnect Facebook</button></div>}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {[[Eye, 'Views', totals.views, 'Content views from posts'], [Heart, 'Reactions', totals.reactions, 'Likes and other reactions'], [MessageCircle, 'Comments', totals.comments, 'Comments on these posts'], [Share2, 'Shares', totals.shares, 'Times shared'], [TrendingUp, 'Engagement / views', engagementRate == null ? null : `${engagementRate.toFixed(1)}%`, 'Reactions + comments + shares']].map(([Icon, title, value, note]) => <article key={title} className="rounded-xl border border-white/10 bg-[#262626] p-4"><div className="flex items-center justify-between"><span className="text-[10px] font-semibold uppercase tracking-wide text-white/45">{title}</span><Icon className="h-4 w-4 text-[#10B981]" /></div><p className="mt-3 text-2xl font-bold">{value == null ? '—' : typeof value === 'string' ? value : formatCount(value)}</p><p className="mt-1 text-[10px] text-white/40">{note}</p></article>)}
    </section>

    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-sm font-semibold">Video views ranking</h2><p className="mt-1 text-xs text-white/45">Videos ranked by lifetime views, with engagement as a tie-breaker.</p></div><span className="text-[10px] text-white/35">{videoRanking.length} video{videoRanking.length === 1 ? '' : 's'} tracked</span></div>
      {!videoRanking.length ? <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-white/40">No published videos from this template yet.</p>
        : !rankedWithViews.length && loading ? <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-white/40">Loading video view counts…</p>
          : !rankedWithViews.length ? <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-white/40">No video view counts are available yet. Refresh insights or check the Page’s <code>read_insights</code> permission.</p>
            : <div className="space-y-3" role="list" aria-label="Videos ranked by views">{rankedWithViews.slice(0, 10).map((post, index) => {
              const engagement = getEngagement(post.metrics);
              const rate = post.metrics.views ? (engagement / post.metrics.views) * 100 : 0;
              return <article key={post.id} role="listitem" className="grid gap-2 sm:grid-cols-[32px_minmax(0,1fr)_auto] sm:items-center">
                <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${index === 0 ? 'bg-[#ffd34d]/15 text-[#ffd34d]' : 'bg-white/5 text-white/55'}`}>{index + 1}</span>
                <div className="min-w-0"><div className="mb-1 flex items-center justify-between gap-3"><p className="truncate text-[11px] text-white/75">{post.caption || post.title || 'Published video'}</p>{post.permalinkUrl && <a href={post.permalinkUrl} target="_blank" rel="noreferrer" aria-label="Open published video" className="shrink-0 text-emerald-300 hover:text-emerald-200"><ExternalLink className="h-3.5 w-3.5" /></a>}</div><div className="h-2 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-gradient-to-r from-[#224b55] to-[#10B981] transition-[width]" style={{ width: `${Math.max(1.5, (post.metrics.views / maxViews) * 100)}%` }} /></div><p className="mt-1 text-[9px] text-white/35">{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : 'Date unavailable'} · {formatCount(engagement)} engagements · {rate.toFixed(1)}% engagement/views</p></div>
                <strong className="pl-9 text-xs font-semibold text-white/80 sm:pl-3">{formatCount(post.metrics.views)} views</strong>
              </article>;
            })}</div>}
    </section>

    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
      <div><h2 className="text-sm font-semibold">Inspiration performance comparison</h2><p className="mt-1 text-xs text-white/45">Compare the average views of your posts that used each saved reference.</p></div>
      {!activeInspirations.length ? <p className="rounded-xl border border-dashed border-white/10 p-5 text-xs text-white/40">Add and enable references in Inspiration Tracker to compare their use against your campaign results.</p>
        : <div className="space-y-2">{inspirationPerformance.map(({ reference, postCount, measuredCount, averageViews }) => <article key={reference.id} className="grid gap-3 rounded-xl border border-white/5 bg-[#1F1F1F] p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="truncate text-xs font-semibold text-white/80">{reference.label}</span><span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] text-white/45">{reference.priority || 'secondary'} · {reference.influence ?? 50}%</span></div><p className="mt-1 text-[10px] text-white/40">{(reference.elements || []).map((element) => ELEMENT_LABELS[element] || element).join(', ') || 'No selected elements'}</p><a href={reference.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[9px] text-emerald-300 hover:text-emerald-200">Open reference <ExternalLink className="h-3 w-3" /></a></div><div className="text-left sm:text-right"><p className="text-sm font-bold text-white/80">{averageViews == null ? '—' : formatCount(Math.round(averageViews))}</p><p className="text-[9px] text-white/40">avg views · {measuredCount}/{postCount} attributed posts measured</p></div></article>)}</div>}
      {activeInspirations.length > 0 && !hasReferenceSnapshots && <p className="rounded-lg border border-amber-300/15 bg-amber-300/[0.04] p-3 text-[10px] leading-relaxed text-amber-100/65">Published posts before this update don’t contain inspiration snapshots, so they can’t be attributed retroactively. New posts will save the active references used at publish time.</p>}
      <div className="rounded-xl border border-white/5 bg-[#1F1F1F] p-3"><p className="text-[10px] font-semibold text-white/65">Reference attribution</p><p className="mt-1 text-[10px] leading-relaxed text-white/40">The comparison above shows how your own posts performed when they were created with each reference enabled. Direct public competitor post metrics are shown in the benchmark below when available from Apify.</p></div>
    </section>

    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-sm font-semibold">Competitor post benchmark</h2><p className="mt-1 max-w-2xl text-xs text-white/45">Scrape recent public posts from the Facebook Pages saved in Inspiration Tracker, then compare their reported views and engagement with yours.</p></div><button type="button" onClick={fetchCompetitorPosts} disabled={!apifyStatus.configured || !facebookInspirations.length || competitorLoading} title={!apifyStatus.configured ? 'Add APIFY_API_TOKEN to .env.local and restart Vite' : !facebookInspirations.length ? 'Add an active Facebook Page link to Inspiration Tracker' : undefined} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40">{competitorLoading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}{competitorPosts.length ? 'Refresh competitor posts' : 'Fetch competitor posts'}</button></div>
      {!apifyStatus.configured && <p role="status" className="rounded-lg border border-amber-300/15 bg-amber-300/[0.04] p-3 text-[10px] leading-relaxed text-amber-100/70">Add <code>APIFY_API_TOKEN</code> to <code>.env.local</code> and restart Vite to enable this section. The token stays on the local server and is not sent to the browser.</p>}
      {apifyStatus.configured && !facebookInspirations.length && <p className="rounded-lg border border-white/5 bg-[#1F1F1F] p-3 text-[10px] text-white/45">Add an active public Facebook Page link in Inspiration Tracker. This scraper cannot fetch X, Instagram, or general website posts.</p>}
      {apifyStatus.configured && facebookInspirations.length > 0 && <p className="text-[10px] leading-relaxed text-white/35">Up to 5 Facebook Pages and 10 posts per Page per scrape. Apify usage charges may apply; its current listed actor price starts at $2 per 1,000 posts, and other usage costs may vary. Recent results are reused for 10 minutes.</p>}
      {competitorError && <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[0.04] p-3 text-[10px] text-rose-100/75">{competitorError}</p>}
      {competitorNotice && <p role="status" className="rounded-lg border border-white/5 bg-[#1F1F1F] p-3 text-[10px] leading-relaxed text-white/50">{competitorNotice}</p>}
      {competitorUpdatedAt && <p className="text-[9px] text-white/35">Scraped {new Date(competitorUpdatedAt).toLocaleString()} · {competitorPosts.length} posts returned</p>}
      {competitorUpdatedAt && !competitorPosts.length && <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-white/40">Apify returned no public posts for these references. Check that the links are public Facebook Pages and try again.</p>}
      {competitorPosts.length > 0 && <>
        <div className="grid gap-3 sm:grid-cols-2"><article className="rounded-xl border border-white/5 bg-[#1F1F1F] p-3"><p className="text-[9px] font-semibold uppercase tracking-wide text-white/40">Your average video views</p><p className="mt-2 text-xl font-bold text-white/80">{ownAverageVideoViews == null ? '—' : formatCount(Math.round(ownAverageVideoViews))}</p><p className="mt-1 text-[9px] text-white/35">Across {measuredOwnVideoViews.length} measured videos from this template</p></article><article className="rounded-xl border border-white/5 bg-[#1F1F1F] p-3"><p className="text-[9px] font-semibold uppercase tracking-wide text-white/40">Inspiration Page average video views</p><p className="mt-2 text-xl font-bold text-white/80">{competitorAverageVideoViews == null ? '—' : formatCount(Math.round(competitorAverageVideoViews))}</p><p className="mt-1 text-[9px] text-white/35">Across {measuredCompetitorVideoViews.length} scraped videos with reported views</p></article></div>
        <div className="space-y-2"><div><h3 className="text-xs font-semibold text-white/75">Performance by inspiration Page</h3><p className="mt-1 text-[10px] text-white/40">Averages use only the posts Apify returned for each Page. The top post gives you a concrete format or idea to study.</p></div>
          <div className="grid gap-3 md:grid-cols-2">{competitorReferenceSummaries.map(({ reference, referencePosts, postsWithViews, averageVideoViews, averageEngagement, topPost }) => <article key={reference.id} className="space-y-3 rounded-xl border border-white/5 bg-[#1F1F1F] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-xs font-semibold text-white/80">{reference.label}</p><a href={reference.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[9px] text-emerald-300 hover:text-emerald-200">Open Page <ExternalLink className="h-3 w-3" /></a></div><span className="rounded-full border border-white/10 px-2 py-1 text-[9px] text-white/50">{referencePosts.length} scraped posts</span></div>
            <div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-white/[0.03] p-2"><p className="text-[8px] uppercase tracking-wide text-white/40">Avg video views</p><p className="mt-1 text-sm font-bold text-white/80">{averageVideoViews == null ? '—' : formatCount(Math.round(averageVideoViews))}</p><p className="text-[8px] text-white/35">{postsWithViews.length} videos with view data</p></div><div className="rounded-lg bg-white/[0.03] p-2"><p className="text-[8px] uppercase tracking-wide text-white/40">Avg interactions</p><p className="mt-1 text-sm font-bold text-white/80">{averageEngagement == null ? '—' : formatCount(Math.round(averageEngagement))}</p><p className="text-[8px] text-white/35">Reactions + comments + shares</p></div></div>
            {topPost ? <div className="border-t border-white/5 pt-3"><div className="flex items-center justify-between gap-2"><p className="text-[9px] font-semibold uppercase tracking-wide text-[#ffd34d]">Top scraped post</p><p className="text-[9px] text-white/45">{topPost.views == null ? 'Views unavailable' : `${formatCount(topPost.views)} views`} · {formatCount(getEngagement(topPost))} interactions</p></div><p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[10px] leading-relaxed text-white/60">{topPost.caption || 'No public caption returned.'}</p>{topPost.postUrl && <a href={topPost.postUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[9px] text-emerald-300 hover:text-emerald-200">Study this post <ExternalLink className="h-3 w-3" /></a>}</div> : <p className="border-t border-white/5 pt-3 text-[10px] text-white/40">No posts were matched to this Page in the scrape. Confirm the saved link is its public Facebook Page.</p>}
          </article>)}</div>
        </div>
        <div className="space-y-2">{rankedCompetitorPosts.slice(0, 10).map((post, index) => <article key={`${post.sourceReferenceId}-${post.id}`} className="grid gap-3 rounded-xl border border-white/5 bg-[#1F1F1F] p-3 sm:grid-cols-[32px_minmax(0,1fr)_auto] sm:items-center"><span className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${index === 0 ? 'bg-[#ffd34d]/15 text-[#ffd34d]' : 'bg-white/5 text-white/55'}`}>{index + 1}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="truncate text-[10px] font-semibold text-white/70">{post.sourceReferenceName}</span><span className="rounded-full border border-white/10 px-2 py-0.5 text-[8px] uppercase text-white/45">{post.isVideo ? 'video' : 'post'}</span>{post.publishedAt && <span className="text-[9px] text-white/35">{new Date(post.publishedAt).toLocaleDateString()}</span>}</div><p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[10px] leading-relaxed text-white/60">{post.caption || 'No public caption returned.'}</p>{post.postUrl && <a href={post.postUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[9px] text-emerald-300 hover:text-emerald-200">Open post <ExternalLink className="h-3 w-3" /></a>}</div><div className="flex flex-wrap gap-2 text-[9px] text-white/50 sm:justify-end"><span>{post.views == null ? '— views' : `${formatCount(post.views)} views`}</span><span>{formatCount(getEngagement(post))} interactions</span></div></article>)}</div>
      </>}
    </section>

    <section className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-sm font-semibold">Published posts</h2><p className="mt-1 text-xs text-white/45">{totals.posts} recorded post{totals.posts === 1 ? '' : 's'}{selectedPage ? ` · ${selectedPage.name}` : ''}</p></div>{lastUpdated && <p className="text-[10px] text-white/35">Metrics refreshed {new Date(lastUpdated).toLocaleString()}</p>}</div>
      {!posts.length ? <div className="rounded-2xl border border-dashed border-white/15 bg-[#262626] p-10 text-center"><BarChart3 className="mx-auto h-7 w-7 text-white/25" /><p className="mt-3 text-sm font-semibold text-white/70">No published posts to measure yet</p><p className="mt-1 text-xs text-white/40">Posts published from this template will appear here after they’re recorded in the campaign history.</p></div> : <div className="grid gap-3">{posts.map((post) => {
        const metrics = metricsByPost[post.postId];
        return <article key={post.id} className="rounded-2xl border border-white/10 bg-[#262626] p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] uppercase text-white/50">{post.mediaType || 'post'}</span><span className="text-[10px] text-white/40">{post.publishedAt ? new Date(post.publishedAt).toLocaleString() : 'Published date unavailable'}</span></div><p className="mt-2 line-clamp-2 whitespace-pre-wrap text-xs leading-relaxed text-white/75">{post.caption || 'Published content'}</p><p className="mt-2 font-mono text-[9px] text-white/30">Post ID: {post.postId}</p></div>{post.permalinkUrl && <a href={post.permalinkUrl} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-emerald-300 hover:text-emerald-200">View post <ExternalLink className="h-3 w-3" /></a>}</div><div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/5 pt-3 sm:grid-cols-5"><Metric icon={Eye} label="Views" value={metrics?.views} loading={loading && !metrics} /><Metric icon={TrendingUp} label="Engagements" value={metrics ? getEngagement(metrics) : null} loading={loading && !metrics} /><Metric icon={Heart} label="Reactions" value={metrics?.reactions} loading={loading && !metrics} /><Metric icon={MessageCircle} label="Comments" value={metrics?.comments} loading={loading && !metrics} /><Metric icon={Share2} label="Shares" value={metrics?.shares} loading={loading && !metrics} /></div>{metrics?.error && <p className="mt-3 text-[10px] text-amber-100/65">Some metrics unavailable: {metrics.error}</p>}</article>;
      })}</div>}</section>
    <p className="text-[10px] leading-relaxed text-white/35">View metrics are provided by Meta Insights and require Page access plus the <code>read_insights</code> permission. Reactions, comments, and shares come from the connected Page post. This dashboard only includes posts published from this template.</p>
  </main>;
}

function Metric({ icon: Icon, label, value, loading }) {
  return <div className="rounded-lg border border-white/5 bg-[#1F1F1F] p-2.5"><div className="flex items-center gap-1.5 text-[9px] text-white/40"><Icon className="h-3 w-3" />{label}</div><p className="mt-1.5 text-sm font-semibold text-white/80">{loading ? '…' : value == null ? '—' : formatCount(value)}</p></div>;
}
