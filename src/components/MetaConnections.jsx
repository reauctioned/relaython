import React, { useEffect, useState } from 'react';
import { ExternalLink, Facebook, Instagram, KeyRound, LoaderCircle, LogOut, Music2, ShieldCheck } from 'lucide-react';

export default function MetaConnections() {
  const [status, setStatus] = useState({ configured: false, connected: false, pages: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/meta/status', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to check Meta connection.');
      setStatus(result);
      setError('');
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('meta');
    if (result === 'connected') setNotice('Meta sign-in succeeded and at least one Facebook Page is available.');
    else if (result === 'no-pages') setNotice('Meta sign-in succeeded, but no manageable Facebook Pages were returned. Check your Page role and permissions below.');
    else if (result === 'connect-failed') setNotice('Meta sign-in started but the server could not finish connecting. See the connection details below.');
    else if (result === 'denied') setNotice('Meta sign-in was canceled or denied.');
    else if (result === 'invalid-state') setNotice('The sign-in session expired or did not match. Start the connection again.');
  }, []);

  const connect = async (includeInstagram = false) => {
    setError('');
    try {
      const connectUrl = includeInstagram ? '/api/meta/connect?instagram=1' : '/api/meta/connect';
      const response = await fetch(connectUrl, { redirect: 'manual' });
      if (response.status === 503) {
        const result = await response.json();
        throw new Error(result.error);
      }
      window.location.assign(connectUrl);
    } catch (connectError) {
      setError(connectError.message || 'Could not begin Meta sign-in.');
    }
  };

  const instagramAccounts = (status.pages || []).flatMap((page) => page.instagram ? [{ ...page.instagram, pageName: page.name, pageId: page.id }] : []);

  const disconnect = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/meta/disconnect', { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not disconnect Meta.');
      await refresh();
    } catch (disconnectError) {
      setError(disconnectError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <header><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Workspace connections</p><h1 className="mt-1 text-2xl font-bold">Social Accounts</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Connect the social accounts that your campaigns can publish to.</p></header>
      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><div className="rounded-lg border border-white/10 bg-white/5 p-2"><Facebook className="h-4 w-4 text-[#10B981]" /></div><div><h2 className="text-sm font-semibold">Facebook Pages</h2><p className="mt-1 text-xs text-white/45">Facebook Page video publishing</p></div></div><span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${status.hasPages ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-300' : status.connected ? 'border-amber-400/20 bg-amber-400/5 text-amber-200' : 'border-white/10 bg-white/5 text-white/50'}`}>{loading ? 'Checking…' : status.hasPages ? `${status.pages.length} page${status.pages.length === 1 ? '' : 's'} connected` : status.connected ? 'Signed in · no Pages found' : status.configured ? 'Not connected' : 'Needs setup'}</span></div>
        {(notice || status.connectionIssue) && <p role="status" className="rounded-lg border border-amber-300/20 bg-amber-300/5 p-3 text-xs leading-relaxed text-amber-100">{status.connectionIssue || notice}</p>}
        {status.pages?.length > 0 && <div className="grid gap-2 sm:grid-cols-2">{status.pages.map((page) => <div key={page.id} className="flex min-w-0 items-center gap-3 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 py-2.5"><div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-white/10 bg-white/5">{page.picture ? <img src={page.picture} alt={`${page.name} profile`} className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : <div className="flex h-full w-full items-center justify-center"><Facebook className="h-4 w-4 text-[#10B981]" /></div>}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{page.name}</p><p className="mt-0.5 text-[10px] text-emerald-300">Connected</p></div></div>)}</div>}
        {!status.configured && <div className="rounded-xl border border-[#224b55]/35 bg-[#224b55]/10 p-4"><div className="flex items-start gap-3"><KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" /><div><h3 className="text-xs font-semibold">Set up a Meta developer app</h3><ol className="mt-2 list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-white/55"><li>Create a Meta app and add Facebook Login.</li><li>Set the OAuth redirect URI to <code className="rounded bg-black/20 px-1">http://localhost:5173/api/meta/callback</code> in the Meta app.</li><li>Copy <code className="rounded bg-black/20 px-1">.env.example</code> to <code className="rounded bg-black/20 px-1">.env.local</code>; fill in the Meta app ID, secret, and redirect URI.</li><li>Restart the development server and connect again.</li></ol><a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981] hover:text-emerald-300">Open Meta for Developers <ExternalLink className="h-3 w-3" /></a></div></div></div>}
        {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-200">{error}</p>}
        <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">{status.connected ? <><button onClick={connect} disabled={busy || loading} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"><Facebook className="h-3.5 w-3.5" />{status.hasPages ? 'Reconnect Facebook' : 'Retry Page access'}</button><button onClick={disconnect} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-50">{busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}Disconnect Meta</button></> : <button onClick={connect} disabled={!status.configured || loading} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"><Facebook className="h-3.5 w-3.5" />Connect Facebook Page</button>}</div>
      </section>
      {[
        { id: 'instagram', name: 'Instagram', detail: 'Instagram Business and Creator accounts linked to a Facebook Page.', icon: Instagram, href: 'https://developers.facebook.com/apps/', action: 'Open Meta for Developers' },
        { id: 'tiktok', name: 'TikTok', detail: 'Video and photo publishing through TikTok Content Posting API. Direct posting requires app approval.', icon: Music2, href: 'https://developers.tiktok.com/', action: 'Open TikTok for Developers' },
        { id: 'x', name: 'X (Twitter)', detail: 'Publish text and media through the X API. Requires an X developer app and user posting access.', icon: null, href: 'https://developer.x.com/en/portal/dashboard', action: 'Open X Developer Portal' },
      ].map((platform) => {
        const Icon = platform.icon;
        const accounts = platform.id === 'instagram' ? instagramAccounts : [];
        const connected = accounts.length > 0;
        const canStartInstagramConnection = platform.id === 'instagram' && status.configured && !loading;
        return <section key={platform.id} className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/75">{Icon ? <Icon className="h-4 w-4" /> : <span className="text-sm font-bold">X</span>}</div><div><h2 className="text-sm font-semibold">{platform.name}</h2><p className="mt-1 text-xs text-white/45">{platform.detail}</p></div></div><span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${connected ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-300' : 'border-amber-300/20 bg-amber-300/5 text-amber-100/75'}`}>{connected ? `${accounts.length} account${accounts.length === 1 ? '' : 's'} linked` : 'Setup needed'}</span></div>
          {platform.id === 'instagram' && connected ? <div className="grid gap-2 sm:grid-cols-2">{accounts.map((account) => <div key={account.id} className="flex min-w-0 items-center gap-3 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 py-2.5"><div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-white/10 bg-white/5">{account.picture ? <img src={account.picture} alt={`${account.username || account.pageName} profile`} className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : <Instagram className="m-3 h-4 w-4 text-[#10B981]" />}</div><div className="min-w-0"><p className="truncate text-xs font-medium">{account.username ? `@${account.username}` : account.pageName}</p><p className="mt-0.5 truncate text-[10px] text-emerald-300">Linked to {account.pageName}</p></div></div>)}</div> : <div className="rounded-xl border border-[#224b55]/35 bg-[#224b55]/10 p-4"><div className="flex items-start gap-3"><KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" /><div><h3 className="text-xs font-semibold">{platform.id === 'instagram' ? 'Connect through your Meta app' : `Set up ${platform.name} developer access`}</h3><p className="mt-1 text-xs leading-relaxed text-white/55">{platform.id === 'instagram' ? (status.instagramIssue || 'Use a Business or Creator account linked to a Facebook Page. Connect through Meta to grant Instagram account discovery permissions.') : `Create or configure a developer app, enable the platform's publishing permissions, and add the required credentials before account sign-in can be connected here.`}</p><a href={platform.href} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981] hover:text-emerald-300">{platform.action}<ExternalLink className="h-3 w-3" /></a></div></div></div>}
          <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">{platform.id === 'instagram' ? <button type="button" onClick={() => connect(true)} disabled={!canStartInstagramConnection} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"><Instagram className="h-3.5 w-3.5" />{connected ? 'Refresh Instagram access' : 'Connect Instagram'}</button> : <button type="button" disabled className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] opacity-40">{Icon ? <Icon className="h-3.5 w-3.5" /> : <span className="text-xs font-bold">X</span>}Connect {platform.name}</button>}{platform.id !== 'instagram' && <span className="self-center text-[10px] text-white/35">OAuth and publishing connection are not configured yet.</span>}</div>
        </section>;
      })}
      <div className="rounded-xl border border-white/10 bg-[#262626] p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" /><p className="text-xs leading-relaxed text-white/50">Page access tokens stay in the local development server’s memory and aren’t written to browser storage. Restarting Vite disconnects the Pages; production needs encrypted token storage and user authentication. Required Meta permissions: <code>pages_show_list</code>, <code>pages_read_engagement</code>, and <code>pages_manage_posts</code>.</p></div></div>
    </section>
  );
}
