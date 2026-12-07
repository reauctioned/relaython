import React, { useEffect, useState } from 'react';
import { Bot, Clock3, ExternalLink, LoaderCircle, MessageCircleReply, RefreshCw, Send, Trash2 } from 'lucide-react';

function defaultSchedule() {
  const date = new Date(Date.now() + 30 * 60 * 1000);
  date.setSeconds(0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function PostReplyWorkspace({ template, onUpdate, onConnect }) {
  const [pages, setPages] = useState([]);
  const [pageId, setPageId] = useState(template.publishPageId || '');
  const [source, setSource] = useState('comments');
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState('');
  const [scheduledAt, setScheduledAt] = useState(defaultSchedule);
  const [loading, setLoading] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [replyInstruction, setReplyInstruction] = useState('');
  const [error, setError] = useState('');
  const queue = template.engagementQueue || [];

  const refreshPages = async () => {
    try {
      const response = await fetch('/api/meta/status', { cache: 'no-store' });
      const result = await response.json();
      setPages(result.pages || []);
      if (result.pages?.length && !result.pages.some((page) => page.id === pageId)) setPageId(result.pages[0].id);
    } catch { setPages([]); }
  };

  useEffect(() => { refreshPages(); }, []);

  const refreshActivity = async () => {
    if (!pageId) return;
    setLoading(true); setError(''); setItems([]); setSelected(null);
    try {
      const response = await fetch(`/api/meta/engagement?pageId=${encodeURIComponent(pageId)}&source=${source}`, { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load Page activity.');
      setItems(result.items || []);
    } catch (loadError) { setError(loadError.message || 'Could not load Page activity.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (pageId) refreshActivity(); }, [pageId, source]);

  const scheduleReply = (event) => {
    event.preventDefault();
    if (!selected || !message.trim()) return;
    const when = new Date(scheduledAt);
    if (!Number.isFinite(when.getTime()) || when.getTime() <= Date.now()) { setError('Choose a future time for the scheduled reply.'); return; }
    const next = { id: `reply-${Date.now()}`, pageId, pageName: pages.find((page) => page.id === pageId)?.name || 'Facebook Page', commentId: selected.commentId || selected.id, source, author: selected.author, context: selected.message.slice(0, 500), postUrl: selected.postUrl, message: message.trim().slice(0, 8000), scheduledAt: when.toISOString(), status: 'scheduled', createdAt: new Date().toISOString() };
    onUpdate({ publishPageId: pageId, engagementQueue: [...queue, next].slice(-100) });
    setMessage(''); setSelected(null); setError(''); setScheduledAt(defaultSchedule());
  };

  const cancelReply = (item) => onUpdate({ engagementQueue: queue.map((entry) => entry.id === item.id && entry.status === 'scheduled' ? { ...entry, status: 'cancelled', cancelledAt: new Date().toISOString() } : entry) });

  const draftReply = async () => {
    if (!selected || drafting) return;
    setDrafting(true); setError('');
    try {
      const response = await fetch('/api/reply-assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ template, activity: selected, instruction: replyInstruction }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not draft a reply.');
      setMessage(result.text || '');
    } catch (draftError) { setError(draftError.message || 'Could not draft a reply.'); }
    finally { setDrafting(false); }
  };

  return <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:px-10">
    <header><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">{template.code} · {template.title}</p><h1 className="mt-1 text-2xl font-bold">Post / Reply</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Review comments on your Page posts or posts that tag your Page, then schedule a thoughtful reply.</p></header>
    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-xs text-white/60">Facebook Page<select value={pageId} onChange={(event) => { setPageId(event.target.value); onUpdate({ publishPageId: event.target.value }); }} disabled={!pages.length} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white disabled:opacity-50"><option value="">{pages.length ? 'Select a Page' : 'Connect a Page'}</option>{pages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</select></label>
        <label className="text-xs text-white/60">Activity source<select value={source} onChange={(event) => setSource(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white"><option value="comments">Comments on my Page posts</option><option value="tagged">Posts tagging my Page</option></select></label>
        <button type="button" onClick={refreshActivity} disabled={!pageId || loading} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-40">{loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Refresh</button>
      </div>
      {!pages.length && <div className="rounded-lg border border-white/10 bg-[#1F1F1F] p-4"><p className="text-xs text-white/60">Connect or reconnect your Facebook Page to grant comment and Page-tag access.</p><button type="button" onClick={onConnect} className="mt-3 rounded-lg bg-[#10B981] px-3 py-2 text-xs font-bold text-[#101719] hover:bg-emerald-400">Connect Facebook Page</button></div>}
      {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-200">{error}{error.toLowerCase().includes('connect meta') && <button type="button" onClick={onConnect} className="ml-2 underline">Connect Page</button>}</p>}
      {loading && <div className="flex min-h-28 items-center justify-center gap-2 text-xs text-white/45"><LoaderCircle className="h-4 w-4 animate-spin" />Loading Page activity…</div>}
      {!loading && pageId && !error && <div className="grid gap-2 md:grid-cols-2">{items.map((item) => <article key={item.id} role="button" tabIndex={0} onClick={() => { setSelected(item); setError(''); }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(item); setError(''); } }} className={`cursor-pointer rounded-xl border p-4 text-left transition ${selected?.id === item.id ? 'border-[#10B981]/50 bg-[#10B981]/5' : 'border-white/10 bg-[#1F1F1F] hover:border-white/25'}`}><span className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-white/85">{item.author}</span><span className="text-[10px] text-white/35">{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</span></span><span className="mt-2 block line-clamp-3 text-xs leading-relaxed text-white/60">{item.message || '(No text in this post)'}</span><span className="mt-2 block text-[10px] text-white/35">{source === 'comments' ? `On: ${item.postMessage}` : 'Tagged your Page'}</span>{item.postUrl && <a href={item.postUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[10px] text-emerald-300 hover:text-emerald-200">Open on Facebook <ExternalLink className="h-3 w-3" /></a>}</article>)}{!items.length && <p className="rounded-lg border border-dashed border-white/10 p-5 text-xs text-white/40 md:col-span-2">No replyable activity found for this Page and source.</p>}</div>}
    </section>
    {selected && <form onSubmit={scheduleReply} className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><p className="text-xs font-semibold text-emerald-200">Replying to {selected.author}</p><p className="mt-1 text-xs text-white/45">{selected.message || selected.postMessage}</p></div><div className="rounded-xl border border-white/10 bg-[#1F1F1F] p-3"><label className="block text-xs text-white/60">Guidance for the reply AI<input value={replyInstruction} onChange={(event) => setReplyInstruction(event.target.value)} maxLength={800} placeholder="Optional: thank them, clarify a detail, invite them to learn more…" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#262626] px-3 text-xs text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label><button type="button" onClick={draftReply} disabled={drafting} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#10B981]/25 bg-[#10B981]/10 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-[#10B981]/20 disabled:opacity-50">{drafting ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}{drafting ? 'Drafting reply…' : 'Draft with reply AI'}</button><p className="mt-2 text-[10px] text-white/35">The AI only writes a draft. Review and edit it below; it won’t publish until you schedule it.</p></div><label className="block text-xs text-white/65">Reply<textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={8000} rows={4} placeholder="Write a relevant, human response in the Page's voice…" className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label><div className="flex flex-wrap items-end justify-between gap-4"><label className="text-xs text-white/60">Schedule for<input type="datetime-local" min={defaultSchedule()} value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className="mt-2 block h-10 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white" /></label><button type="submit" disabled={!message.trim()} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:opacity-40"><Clock3 className="h-4 w-4" />Schedule reply</button></div><p className="text-[10px] leading-relaxed text-white/35">Scheduled replies are published by this browser's local scheduler. Keep the app and dev server running. Each scheduled reply is sent as a public Facebook comment.</p></form>}
    <section className="space-y-3 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div className="flex items-center gap-2"><MessageCircleReply className="h-4 w-4 text-[#10B981]" /><h2 className="text-sm font-semibold">Reply schedule</h2></div>{queue.length ? <div className="space-y-2">{[...queue].sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)).map((item) => <article key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-white/10 bg-[#1F1F1F] p-3"><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-white/80">{item.pageName} · {item.author}</p><p className="mt-1 text-xs text-white/55">{item.message}</p><p className="mt-1 text-[10px] text-white/35">{item.status === 'scheduled' ? 'Scheduled' : item.status} · {new Date(item.scheduledAt).toLocaleString()}</p>{item.error && <p className="mt-1 text-[10px] text-rose-200">{item.error}</p>}</div>{item.status === 'scheduled' && <button type="button" aria-label="Cancel scheduled reply" onClick={() => cancelReply(item)} className="rounded-lg p-2 text-white/45 hover:bg-white/5 hover:text-rose-200"><Trash2 className="h-4 w-4" /></button>}</article>)}</div> : <p className="text-xs text-white/40">No replies scheduled yet.</p>}</section>
    <div className="rounded-xl border border-amber-300/15 bg-amber-300/[0.04] p-4 text-[10px] leading-relaxed text-amber-100/60"><Send className="mr-1 inline h-3 w-3" />Page comment and tagged-post access needs Meta's optional <code>pages_read_user_content</code> and <code>pages_manage_engagement</code> permissions. They are not requested by default because Meta rejected them for this app. After enabling them for the app, set <code>META_ENABLE_ENGAGEMENT_SCOPES=true</code> in <code>.env.local</code> and restart Vite.</div>
  </main>;
}
