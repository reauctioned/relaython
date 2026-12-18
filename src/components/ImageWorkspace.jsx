import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Download, Image as ImageIcon, LoaderCircle, Sparkles } from 'lucide-react';
import { readImageAsset, storeImageAsset } from '../lib/mediaAssets';
import { createLocalSample, convertToPng } from '../lib/localImageSample';
import { loadTemplateBrandInputs } from '../lib/brandAssets';
import BrandConsistencyReview from './BrandConsistencyReview';

const IMAGE_RATES = { '512px': 0.045, '1K': 0.067, '2K': 0.101 };
const RATIOS = [
  ['1:1', 'Square · Instagram / Facebook'],
  ['4:5', 'Portrait feed · Instagram'],
  ['9:16', 'Stories · Reels · TikTok'],
  ['16:9', 'Landscape · Facebook / YouTube'],
  ['4:3', 'Classic landscape'],
  ['3:2', 'Photo landscape'],
];

export default function ImageWorkspace({ template, onUpdate, providerStatus = [], onOpenPostReply, onReviewToPreview }) {
  const settings = template.imageSettings || {};
  const [prompt, setPrompt] = useState(settings.prompt || '');
  useEffect(() => {
    if (!settings.prompt && template.ideaBoard?.generationMode === 'image' && template.ideaBoard?.script) setPrompt(template.ideaBoard.script);
  }, [template.ideaBoard?.generationMode, template.ideaBoard?.script, settings.prompt]);
  const [aspectRatio, setAspectRatio] = useState(settings.aspectRatio || '1:1');
  const [resolution, setResolution] = useState(settings.resolution || '1K');
  const [maxSpendUsd, setMaxSpendUsd] = useState(Number(settings.maxSpendUsd) || 0.15);
  const [imageModel, setImageModel] = useState(settings.model || 'gemini-3.1-flash-image');
  const [imageUrl, setImageUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const connected = Boolean(providerStatus.find((item) => item.id === 'google')?.connected);
  const localSample = imageModel === 'local-sample-renderer';
  const estimatedCost = localSample ? 0 : IMAGE_RATES[resolution];
  const imageJob = template.imageJob;
  const promptText = useMemo(() => [
    `Create polished, brand-safe social campaign artwork for ${template.title}.`,
    `Creative direction: ${prompt.trim()}`,
    `Campaign objective: ${template.description || 'Create a memorable, useful post for the intended audience.'}`,
    `Brand voice: ${template.styleVault?.voice || template.tone || 'Clear and human.'}`,
    `Visual style: ${template.styleVault?.visualStyle || 'Refined, cohesive, contemporary campaign design.'}`,
    template.styleVault?.brandRead ? `Detected brand character: ${template.styleVault.brandRead}` : '',
    template.styleVault?.audienceFit ? `Audience direction: ${template.styleVault.audienceFit}` : '',
    `Brand colors: ${template.styleVault?.colorCues || 'Use restrained charcoal, deep teal, and a small warm yellow accent.'}`,
    Array.isArray(template.styleVault?.colorPalette) && template.styleVault.colorPalette.length ? `Brand palette: ${template.styleVault.colorPalette.map((color) => `${color.name} ${color.hex} (${color.role || 'brand color'})`).join(', ')}.` : '',
    template.styleVault?.logoAssetId ? 'A brand logo image is attached. Preserve its exact mark, proportions, and colors.' : '',
    template.styleVault?.referenceImageAssetId ? 'A sample campaign image is attached as a visual style reference. Match its visual language without copying its content.' : '',
    'Keep the main subject clear, avoid generic stock-photo composition, and do not invent logos or brand marks. Do not add readable text unless the user specifically asked for exact wording.',
  ].join('\n\n'), [prompt, template]);

  useEffect(() => {
    let cancelled = false;
    if (!imageJob?.assetId) return undefined;
    readImageAsset(imageJob.assetId).then((blob) => {
      if (!cancelled && blob) setImageUrl((current) => { if (current) URL.revokeObjectURL(current); return URL.createObjectURL(blob); });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [template.id, imageJob?.assetId]);
  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl); }, [imageUrl]);

  const generateImage = async () => {
    setConfirmOpen(false);
    setError('');
    setGenerating(true);
    onUpdate({ imageSettings: { prompt, aspectRatio, resolution, maxSpendUsd, model: imageModel }, imageJob: { status: 'generating', createdAt: new Date().toISOString(), model: imageModel, aspectRatio, resolution, estimatedCostUsd: estimatedCost }, publishReview: { status: 'needs-review' }, publishResult: null });
    try {
      let blob; let result;
      const brandAssets = await loadTemplateBrandInputs(template);
      if (localSample) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        const logo = brandAssets.find((asset) => asset.role === 'logo');
        const logoDataUrl = logo ? `data:${logo.mimeType};base64,${logo.data}` : '';
        blob = await convertToPng(createLocalSample({ title: template.title, prompt, aspectRatio, style: template.styleVault?.visualStyle, colors: template.styleVault?.colorCues, logoDataUrl }));
        result = { model: 'local-sample-renderer', estimatedCostUsd: 0 };
      } else {
        const response = await fetch('/api/generate-image', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: promptText, aspectRatio, resolution, maxSpendUsd, brandAssets }),
        });
        result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Image generation failed.');
        const raw = atob(result.data);
        const bytes = Uint8Array.from(raw, (character) => character.charCodeAt(0));
        blob = new Blob([bytes], { type: result.mimeType || 'image/png' });
      }
      const assetId = `image-${template.id}-${Date.now()}`;
      await storeImageAsset(assetId, blob);
      const nextUrl = URL.createObjectURL(blob);
      setImageUrl((current) => { if (current) URL.revokeObjectURL(current); return nextUrl; });
      const completed = { id: assetId, assetId, status: 'completed', createdAt: new Date().toISOString(), model: result.model, aspectRatio, resolution, estimatedCostUsd: result.estimatedCostUsd, mimeType: blob.type, sizeBytes: blob.size };
      onUpdate({ imageJob: completed, imageEvents: [...(template.imageEvents || []), completed].slice(-100) });
    } catch (generationError) {
      const failed = { id: `image-${Date.now()}`, status: 'failed', createdAt: new Date().toISOString(), model: imageModel, aspectRatio, resolution, estimatedCostUsd: 0, error: generationError.message };
      onUpdate({ imageJob: failed, imageEvents: [...(template.imageEvents || []), failed].slice(-100) });
      setError(generationError.message || 'Image generation failed.');
    } finally { setGenerating(false); }
  };

  return <main className="mx-auto min-w-0 w-full max-w-6xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">{template.code} · {template.title}</p><h1 className="mt-1 text-2xl font-bold">Create Image</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Generate brand-guided campaign artwork with the same review-first setup as video.</p></div><button type="button" onClick={onOpenPostReply} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Post / Reply <ArrowRight className="h-3.5 w-3.5" /></button></header>
    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
      <section className="min-w-0 space-y-5 rounded-2xl border border-white/10 bg-[#262626] p-4 shadow-lg sm:p-5">
        <div><h2 className="text-sm font-semibold">Creative setup</h2><p className="mt-1 text-xs text-white/45">The selected template's visual style and brand colors are included with your prompt.</p></div>
        <label className="block text-xs text-white/65">Image model<select value={imageModel} onChange={(event) => { setImageModel(event.target.value); onUpdate({ imageSettings: { prompt, aspectRatio, resolution, maxSpendUsd, model: event.target.value } }); }} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none"><option value="local-sample-renderer">Local sample renderer · Free · no API</option><option value="gemini-3.1-flash-image" disabled={!connected}>Gemini 3.1 Flash Image · {connected ? 'Connected' : 'Not configured'}</option></select><span className="mt-1 block text-[10px] text-white/35">{localSample ? 'Creates an illustrative image locally to test layout, prompt handoff, preview, and download. It is not AI generated.' : 'Configure the Gemini key in AI Providers. Image generation may incur usage charges.'}</span></label>
        <label className="block text-xs text-white/65">Image idea<textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} onBlur={() => onUpdate({ imageSettings: { prompt, aspectRatio, resolution, maxSpendUsd } })} rows={5} maxLength={1500} placeholder="Describe the subject, visual hook, setting, composition, and mood. Keep the brand references specific." className="mt-2 w-full resize-y rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label>
        <fieldset><legend className="text-xs font-semibold text-white/75">Social aspect ratio</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{RATIOS.map(([ratio, label]) => <button key={ratio} type="button" onClick={() => { setAspectRatio(ratio); onUpdate({ imageSettings: { prompt, aspectRatio: ratio, resolution, maxSpendUsd } }); }} className={`rounded-lg border p-3 text-left ${aspectRatio === ratio ? 'border-[#10B981]/60 bg-[#10B981]/10' : 'border-white/10 bg-[#1F1F1F] hover:border-white/25'}`}><span className="block text-xs font-semibold">{label.split(' · ')[0]}</span><span className="mt-1 block text-[10px] text-white/40">{ratio} · {label.split(' · ').slice(1).join(' · ')}</span></button>)}</div></fieldset>
        <label className="block text-xs text-white/65">Image resolution<select value={resolution} onChange={(event) => { setResolution(event.target.value); onUpdate({ imageSettings: { prompt, aspectRatio, resolution: event.target.value, maxSpendUsd } }); }} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none"><option>512px</option><option>1K</option><option>2K</option></select></label>
      </section>
      <aside className="min-w-0 space-y-5">
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><h2 className="text-sm font-semibold">Generation budget</h2><p className="mt-1 text-xs text-white/45">{localSample ? 'Local sample mode is free and runs in your browser.' : 'Set a maximum before any image request is sent.'}</p></div><div className="rounded-xl border border-white/10 bg-[#1F1F1F] p-4"><p className="text-xs text-white/55">Estimated generation</p><p className="mt-1 text-2xl font-bold">{localSample ? 'Free' : `$${estimatedCost.toFixed(3)}`} <span className="text-xs font-normal text-white/45">{localSample ? 'local sample' : `per image · ${resolution}`}</span></p></div>{!localSample && <label className="block text-xs text-white/65">Maximum spend per image (USD)<input type="number" min="0.01" max="5" step="0.01" value={maxSpendUsd} onChange={(event) => { setMaxSpendUsd(Math.max(0, Number(event.target.value) || 0)); onUpdate({ imageSettings: { prompt, aspectRatio, resolution, maxSpendUsd: Math.max(0, Number(event.target.value) || 0), model: imageModel } }); }} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white" /></label>}<button type="button" disabled={!prompt.trim() || (!localSample && (!connected || maxSpendUsd < estimatedCost)) || generating} onClick={() => localSample ? generateImage() : setConfirmOpen(true)} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-3 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40">{generating ? <><LoaderCircle className="h-4 w-4 animate-spin" />Generating…</> : <><Sparkles className="h-4 w-4" />Generate image</>}</button>{!connected && !localSample && <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('technergy:navigate', { detail: 'ai-providers' }))} className="w-full rounded-lg border border-white/10 px-3 py-2 text-xs text-white/65 hover:bg-white/5">Configure AI provider</button>}</section>
        {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-200">{error}</p>}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">Image preview</h2>{imageJob?.status === 'completed' && <p className="mt-1 text-[10px] text-white/40">{imageJob.aspectRatio} · {imageJob.resolution} · {imageJob.model}</p>}</div><ImageIcon className="h-4 w-4 text-[#10B981]" /></div><div className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#1F1F1F]">{imageUrl ? <img src={imageUrl} alt={`Generated campaign artwork for ${template.title}`} className="max-h-[520px] max-w-full object-contain" /> : <div className="p-8 text-center"><ImageIcon className="mx-auto h-8 w-8 text-white/20" /><p className="mt-3 text-xs text-white/40">Your generated artwork will appear here.</p></div>}</div>{imageUrl && <><BrandConsistencyReview template={template} assetId={imageJob?.assetId || imageJob?.id || 'image-current'} mediaLabel="image" onUpdate={onUpdate} /><a href={imageUrl} download={`${template.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-campaign.png`} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/5"><Download className="h-3.5 w-3.5" />Download image</a><button type="button" onClick={onReviewToPreview} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-3 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400"><Check className="h-3.5 w-3.5" />Review caption and publish</button></>}</section>
      </aside>
    </div>
    {confirmOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="image-confirm-title"><section className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-6 shadow-2xl"><div><h2 id="image-confirm-title" className="text-lg font-bold">Generate this image?</h2><p className="mt-2 text-sm leading-relaxed text-white/60">This sends your prompt and template style notes to Gemini. The estimated generation cost is <strong className="text-white">${estimatedCost.toFixed(3)}</strong>; actual provider pricing may vary.</p></div><div className="flex justify-end gap-2 border-t border-white/10 pt-4"><button type="button" onClick={() => setConfirmOpen(false)} className="rounded-lg px-4 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Cancel</button><button type="button" onClick={generateImage} className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#101719] hover:bg-emerald-400">Confirm and generate</button></div></section></div>}
  </main>;
}
