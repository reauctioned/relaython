import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, ExternalLink, Eye, Heart, LoaderCircle, MessageCircle, RefreshCw, Share2, TrendingUp } from 'lucide-react';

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
      caption: event.caption || template.postCaption || template.ideaBoard?.script || template.imageSettings?.prompt || template.videoSettings?.visualPrompt || '',
    }));
  }).sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)).slice(0, 12);
}

function formatCount(value) {
  return Number.isFinite(Number(value)) ? new Intl.NumberFormat().format(Number(value)) : '—';
}

function metricValue(metrics, name) {
  const entry = metrics?.find((metric) => metric.name === name);
  const raw = entry?.values?.[0]?.value;
  return Number.isFinite(Number(raw)) ? Number(raw) : null;
}

export default function InsightsDashboard({ template, onReconnect }) {
  const [pages, setPages] = useState([]);
  const [selectedPageId, setSelectedPageId] = useState(template.publishPageId || '');
  const [metricsByPost, setMetricsByPost] = useState({});
  const [loading, setLoading] = useState(false);
  const [refreshError, setRefreshError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const posts = useMemo(() => publishedPostsForTemplate(template).filter((post) => !selectedPageId || !post.pageId || post.pageId === selectedPageId).slice(0, 20), [template, selectedPageId]);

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
    if (!selectedPageId || !posts.length) { setMetricsByPost({}); setLoading(false); return undefined; }
    let cancelled = false;
    setLoading(true);
    setRefreshError('');
    const requestedPosts = posts.slice(0, 12);
    fetch(`/api/meta/insights?pageId=${encodeURIComponent(selectedPageId)}&postIds=${encodeURIComponent(requestedPosts.map((post) => post.postId).join(','))}`, { cache: 'no-store' })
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

  return <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:px-10">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Campaign performance · {template.code}</p><h1 className="mt-1 text-2xl font-bold">Insights</h1><p className="mt-2 max-w-2xl text-sm text-white/60">See views and engagement for posts published from this template to your connected Facebook Page.</p></div><button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading || !selectedPageId} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#262626] px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40">{loading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}Refresh insights</button></header>

    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#262626] p-4"><div><p className="text-xs font-semibold text-white/80">Facebook Page</p><p className="mt-1 text-[10px] text-white/40">Showing the latest 12 posts published by this template; metrics refresh from Meta when requested.</p></div><select aria-label="Facebook Page for insights" value={selectedPageId} onChange={(event) => setSelectedPageId(event.target.value)} disabled={!pages.length} className="h-10 min-w-52 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white disabled:opacity-50"><option value="">{pages.length ? 'Choose a Page' : 'Connect a Facebook Page'}</option>{pages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</select></section>

    {refreshError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-xs leading-relaxed text-amber-100/80"><p>{refreshError}{/read_insights|permission|insight/i.test(refreshError) && <> Reconnect Facebook and approve the <code>read_insights</code> permission to load view metrics.</>}</p><button type="button" onClick={onReconnect} className="rounded-lg border border-amber-200/20 px-3 py-1.5 text-[10px] font-semibold text-amber-50 hover:bg-amber-100/5">Open Social Connections</button></div>}
    {hasMissingViews && !refreshError && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3"><p className="text-[10px] text-amber-100/75">Meta returned engagement counts, but view metrics are unavailable for some posts. Reconnect to grant <code>read_insights</code>.</p><button type="button" onClick={onReconnect} className="rounded-lg border border-amber-200/20 px-3 py-1.5 text-[10px] font-semibold text-amber-50 hover:bg-amber-100/5">Reconnect Facebook</button></div>}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {[[Eye, 'Views', totals.views, 'Content views from posts'], [Heart, 'Reactions', totals.reactions, 'Likes and other reactions'], [MessageCircle, 'Comments', totals.comments, 'Comments on these posts'], [Share2, 'Shares', totals.shares, 'Times shared'], [TrendingUp, 'Engagement / views', engagementRate == null ? null : `${engagementRate.toFixed(1)}%`, 'Reactions + comments + shares']].map(([Icon, title, value, note]) => <article key={title} className="rounded-xl border border-white/10 bg-[#262626] p-4"><div className="flex items-center justify-between"><span className="text-[10px] font-semibold uppercase tracking-wide text-white/45">{title}</span><Icon className="h-4 w-4 text-[#10B981]" /></div><p className="mt-3 text-2xl font-bold">{value == null ? '—' : typeof value === 'string' ? value : formatCount(value)}</p><p className="mt-1 text-[10px] text-white/40">{note}</p></article>)}
    </section>

    <section className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-sm font-semibold">Published posts</h2><p className="mt-1 text-xs text-white/45">{totals.posts} recorded post{totals.posts === 1 ? '' : 's'}{selectedPage ? ` · ${selectedPage.name}` : ''}</p></div>{lastUpdated && <p className="text-[10px] text-white/35">Metrics refreshed {new Date(lastUpdated).toLocaleString()}</p>}</div>
      {!posts.length ? <div className="rounded-2xl border border-dashed border-white/15 bg-[#262626] p-10 text-center"><BarChart3 className="mx-auto h-7 w-7 text-white/25" /><p className="mt-3 text-sm font-semibold text-white/70">No published posts to measure yet</p><p className="mt-1 text-xs text-white/40">Posts published from this template will appear here after they’re recorded in the campaign history.</p></div> : <div className="grid gap-3">{posts.map((post) => {
        const metrics = metricsByPost[post.postId];
        const postEngagement = metrics ? (metrics.reactions || 0) + (metrics.comments || 0) + (metrics.shares || 0) : null;
        return <article key={post.id} className="rounded-2xl border border-white/10 bg-[#262626] p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] uppercase text-white/50">{post.mediaType || 'post'}</span><span className="text-[10px] text-white/40">{post.publishedAt ? new Date(post.publishedAt).toLocaleString() : 'Published date unavailable'}</span></div><p className="mt-2 line-clamp-2 whitespace-pre-wrap text-xs leading-relaxed text-white/75">{post.caption || 'Published content'}</p><p className="mt-2 font-mono text-[9px] text-white/30">Post ID: {post.postId}</p></div>{post.permalinkUrl && <a href={post.permalinkUrl} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-emerald-300 hover:text-emerald-200">View post <ExternalLink className="h-3 w-3" /></a>}</div><div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/5 pt-3 sm:grid-cols-5"><Metric icon={Eye} label="Views" value={metrics?.views} loading={loading && !metrics} /><Metric icon={TrendingUp} label="Engagements" value={postEngagement} loading={loading && !metrics} /><Metric icon={Heart} label="Reactions" value={metrics?.reactions} loading={loading && !metrics} /><Metric icon={MessageCircle} label="Comments" value={metrics?.comments} loading={loading && !metrics} /><Metric icon={Share2} label="Shares" value={metrics?.shares} loading={loading && !metrics} /></div>{metrics?.error && <p className="mt-3 text-[10px] text-amber-100/65">Some metrics unavailable: {metrics.error}</p>}</article>;
      })}</div>}</section>
    <p className="text-[10px] leading-relaxed text-white/35">View metrics are provided by Meta Insights and require Page access plus the <code>read_insights</code> permission. Reactions, comments, and shares come from the connected Page post. This dashboard only includes posts published from this template.</p>
  </main>;
}

function Metric({ icon: Icon, label, value, loading }) {
  return <div className="rounded-lg border border-white/5 bg-[#1F1F1F] p-2.5"><div className="flex items-center gap-1.5 text-[9px] text-white/40"><Icon className="h-3 w-3" />{label}</div><p className="mt-1.5 text-sm font-semibold text-white/80">{loading ? '…' : value == null ? '—' : formatCount(value)}</p></div>;
}
