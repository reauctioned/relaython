import React, { useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, ExternalLink, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { DEFAULT_TEXT_MODEL, TEXT_MODEL_STORAGE_KEY, TEXT_MODELS } from '../lib/aiProvider';

export default function AIProviders() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTextModel, setSelectedTextModel] = useState(() => window.localStorage.getItem(TEXT_MODEL_STORAGE_KEY) || DEFAULT_TEXT_MODEL);

  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/providers', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load provider status.');
      setProviders(result.providers || []);
      window.dispatchEvent(new CustomEvent('technergy:provider-status', { detail: result.providers || [] }));
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  const connectedModels = providers.flatMap((provider) => provider.models.map((model) => ({ provider: provider.name, model })));
  const changeTextModel = (model) => {
    setSelectedTextModel(model);
    window.localStorage.setItem(TEXT_MODEL_STORAGE_KEY, model);
  };

  return (
    <main className="mx-auto w-full max-w-5xl space-y-7 px-6 py-8 sm:px-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Workspace configuration</p>
        <h1 className="mt-1 text-2xl font-bold">AI Providers</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/60">Connect providers once for this workspace. Choose an available model when generating content; templates can save generation preferences without storing credentials.</p>
      </header>

      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">Provider connections</h2><p className="mt-1 text-xs text-white/45">Credentials are configured on the server and never saved in browser or template data.</p></div><button onClick={refresh} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/65 hover:bg-white/5 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh status</button></div>
        {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-200">{error}</p>}
        <article className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#1F1F1F] p-4">
          <div className="flex items-center gap-3"><div className="rounded-lg border border-white/10 bg-white/5 p-2"><KeyRound className="h-4 w-4 text-[#10B981]" /></div><div><h3 className="text-sm font-semibold">Google Gemini</h3><p className="mt-1 text-xs text-white/45">Idea Board, video, and image generation</p></div></div>
          <div className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${providers.find((provider) => provider.id === 'google')?.connected ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-300' : 'border-white/10 bg-white/5 text-white/50'}`}>
            {providers.find((provider) => provider.id === 'google')?.connected ? <CheckCircle2 className="h-3 w-3" /> : <CircleAlert className="h-3 w-3" />}
            {loading ? 'Checking…' : providers.find((provider) => provider.id === 'google')?.connected ? 'Connected' : 'Not configured'}
          </div>
        </article>
        <div className="rounded-xl border border-[#224b55]/35 bg-[#224b55]/10 p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" /><div><p className="text-xs font-semibold text-white/80">Configure your key securely</p><ol className="mt-2 list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-white/55"><li>Copy <code className="rounded bg-black/20 px-1">.env.example</code> to <code className="rounded bg-black/20 px-1">.env.local</code>.</li><li>Set <code className="rounded bg-black/20 px-1">GEMINI_API_KEY</code> in that local file.</li><li>Restart the development server and refresh provider status.</li></ol><p className="mt-3 text-[10px] text-white/40">Never paste an API key into a template or browser form. Production needs an authenticated, encrypted credential store before users can manage keys in-app.</p><a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981] hover:text-emerald-300">Get a Gemini API key <ExternalLink className="h-3 w-3" /></a></div></div></div>
      </section>

      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><h2 className="text-sm font-semibold">Active text and analysis model</h2><p className="mt-1 text-xs text-white/45">Switches the model used by Idea Board, scheduled scripts, Inspiration Tracker, Brand Vault suggestions, and AI replies. Image and video generation keep their own model settings.</p></div><label className="block max-w-xl text-xs text-white/60">Workspace model<select value={selectedTextModel} onChange={(event) => changeTextModel(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none">{TEXT_MODELS.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}</select><span className="mt-1.5 block text-[10px] text-white/40">{TEXT_MODELS.find((model) => model.id === selectedTextModel)?.description} If Hydrogen is busy, switch back to Flash Lite.</span></label></section>

      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><h2 className="text-sm font-semibold">Models available to this workspace</h2><p className="mt-1 text-xs text-white/45">Generation options depend on provider connection and model billing. Hydrogen is selectable but returned a temporary high-demand error on the last API test.</p></div>{loading ? <p className="text-xs text-white/45">Checking connected models…</p> : connectedModels.length ? connectedModels.map(({ provider, model }) => <div key={`${provider}-${model}`} className="flex items-center justify-between rounded-lg border border-white/10 bg-[#1F1F1F] px-4 py-3"><div><p className="text-xs font-semibold">{model}</p><p className="mt-1 text-[10px] text-white/40">{provider}</p></div><span className="rounded-full bg-emerald-400/5 px-2 py-1 text-[10px] text-emerald-300">API model</span></div>) : <p className="rounded-lg border border-dashed border-white/10 p-4 text-xs text-white/45">No models connected. Configure Gemini above to enable script, video, and image generation.</p>}</section>
    </main>
  );
}
