import React, { useEffect, useState } from 'react';
import { ExternalLink, Facebook, KeyRound, LoaderCircle, LogOut, ShieldCheck, Youtube } from 'lucide-react';

export default function MetaConnections() {
  const [status, setStatus] = useState({ configured: false, connected: false, pages: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [youtubeStatus, setYoutubeStatus] = useState({ configured: false, connected: false, accountEmail: '' });
  const [youtubeBusy, setYoutubeBusy] = useState(false);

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

  const refreshYoutube = async () => {
    try {
      const response = await fetch('/api/youtube/status', { cache: 'no-store' });
      const result = await response.json();
      if (response.ok) setYoutubeStatus(result);
    } catch { /* The Facebook connection remains usable if YouTube status is unavailable. */ }
  };

  useEffect(() => { refreshYoutube(); }, []);

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('meta');
    const youtubeResult = new URLSearchParams(window.location.search).get('youtube');
    if (result === 'connected') setNotice('Meta sign-in succeeded and at least one Facebook Page is available.');
    else if (result === 'no-pages') setNotice('Meta sign-in succeeded, but no manageable Facebook Pages were returned. Check your Page role and permissions below.');
    else if (result === 'connect-failed') setNotice('Meta sign-in started but the server could not finish connecting. See the connection details below.');
    else if (result === 'denied') setNotice('Meta sign-in was canceled or denied.');
    else if (result === 'invalid-state') setNotice('The sign-in session expired or did not match. Start the connection again.');
    if (youtubeResult === 'connected') setNotice('YouTube connected. Videos will publish to the channel selected in this Google account.');
    else if (youtubeResult === 'connect-failed') setNotice('Google sign-in could not finish. Check the YouTube connection setup below.');
    else if (youtubeResult === 'denied') setNotice('Google sign-in was canceled or denied.');
    else if (youtubeResult === 'invalid-state') setNotice('The Google sign-in session expired or did not match. Start the connection again.');
  }, []);

  const connect = async () => {
    setError('');
    try {
      const connectUrl = '/api/meta/connect';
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

  const connectYoutube = async () => {
    setError('');
    try {
      const response = await fetch('/api/youtube/connect', { redirect: 'manual' });
      if (response.status === 503) {
        const result = await response.json();
        throw new Error(result.error);
      }
      window.location.assign('/api/youtube/connect');
    } catch (connectError) {
      setError(connectError.message || 'Could not begin Google sign-in.');
    }
  };

  const disconnectYoutube = async () => {
    setYoutubeBusy(true);
    setError('');
    try {
      const response = await fetch('/api/youtube/disconnect', { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not disconnect YouTube.');
      await refreshYoutube();
    } catch (disconnectError) {
      setError(disconnectError.message);
    } finally {
      setYoutubeBusy(false);
    }
  };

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
      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><div className="rounded-lg border border-white/10 bg-white/5 p-2"><Youtube className="h-4 w-4 text-rose-400" /></div><div><h2 className="text-sm font-semibold">YouTube</h2><p className="mt-1 text-xs text-white/45">Publish generated videos to a YouTube channel</p></div></div><span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${youtubeStatus.connected ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-300' : 'border-white/10 bg-white/5 text-white/50'}`}>{youtubeStatus.connected ? 'Connected' : youtubeStatus.configured ? 'Not connected' : 'Needs setup'}</span></div>
        {youtubeStatus.connected && <div className="rounded-lg border border-white/10 bg-[#1F1F1F] px-3 py-2.5"><p className="text-xs font-medium">{youtubeStatus.accountEmail || 'Google account connected'}</p><p className="mt-1 text-[10px] text-white/40">Uploads use the YouTube channel selected for this Google account.</p></div>}
        {!youtubeStatus.configured && <div className="rounded-xl border border-[#224b55]/35 bg-[#224b55]/10 p-4"><div className="flex items-start gap-3"><KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" /><div><h3 className="text-xs font-semibold">Set up YouTube publishing</h3><ol className="mt-2 list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-white/55"><li>Create a Google Cloud project and enable YouTube Data API v3.</li><li>Create an OAuth client ID for a Web application.</li><li>Add <code className="rounded bg-black/20 px-1">http://localhost:5173/api/youtube/callback</code> as an authorized redirect URI.</li><li>Add <code className="rounded bg-black/20 px-1">GOOGLE_CLIENT_ID</code> and <code className="rounded bg-black/20 px-1">GOOGLE_CLIENT_SECRET</code> to <code className="rounded bg-black/20 px-1">.env.local</code>, then restart Vite.</li><li>Add your Google account as a test user while the consent screen is in testing mode.</li></ol><a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981] hover:text-emerald-300">Open Google Cloud credentials <ExternalLink className="h-3 w-3" /></a></div></div></div>}
        {youtubeStatus.connectionIssue && <p role="status" className="rounded-lg border border-amber-300/20 bg-amber-300/5 p-3 text-xs leading-relaxed text-amber-100">{youtubeStatus.connectionIssue}</p>}
        <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">{youtubeStatus.connected ? <><button onClick={connectYoutube} disabled={youtubeBusy} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:opacity-40"><Youtube className="h-3.5 w-3.5" />Reconnect YouTube</button><button onClick={disconnectYoutube} disabled={youtubeBusy} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-50">{youtubeBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}Disconnect YouTube</button></> : <button onClick={connectYoutube} disabled={!youtubeStatus.configured || loading} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"><Youtube className="h-3.5 w-3.5" />Connect YouTube</button>}</div>
      </section>
      <div className="rounded-xl border border-white/10 bg-[#262626] p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" /><p className="text-xs leading-relaxed text-white/50">Page access tokens stay in the local development server’s memory and aren’t written to browser storage. Restarting Vite disconnects the Pages; production needs encrypted token storage and user authentication. Required Meta permissions: <code>pages_show_list</code>, <code>pages_read_engagement</code>, <code>pages_manage_posts</code>, <code>pages_manage_engagement</code> for replying, and <code>read_insights</code> for performance metrics.</p></div></div>
      <div className="rounded-xl border border-white/10 bg-[#262626] p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" /><p className="text-xs leading-relaxed text-white/50">YouTube uploads use <code>youtube.upload</code>. Reading channel comments and publishing replies require the broader <code>youtube.force-ssl</code> scope, so reconnect YouTube and approve the updated access before using Reply. Google tokens stay in the local development server’s memory and are cleared when Vite restarts.</p></div></div>
    </section>
  );
}
