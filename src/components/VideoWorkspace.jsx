import React, { useEffect, useMemo, useState } from 'react';
import { Download, Film, Image, Instagram, Layers3, LoaderCircle, Music2, Play, Smartphone, Youtube } from 'lucide-react';

const CHANNELS = [
  { id: 'instagram-reels', label: 'Instagram Reels', icon: Instagram },
  { id: 'facebook-reels', label: 'Facebook Reels', icon: Layers3 },
  { id: 'tiktok', label: 'TikTok', icon: Music2 },
  { id: 'youtube-shorts', label: 'YouTube Shorts', icon: Youtube },
];

const MODELS = [
  { id: 'gemini-omni-1.2-flash', name: 'Gemini Omni 1.2 Flash', note: 'Connected · paid API' },
  { id: 'runway-gen4-turbo', name: 'Runway Gen-4 Turbo', note: 'Not connected yet' },
  { id: 'open-model', name: 'Open video model', note: 'Provider varies · not connected yet' },
];

const VIDEO_RATES_PER_SECOND = { '360p': 0.023, '720p': 0.07, '1080p': 0.104 };
const VIDEO_ASSET_DB = 'technergy.media.v1';

function openVideoAssetStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(VIDEO_ASSET_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('videos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeVideoAsset(id, blob) {
  const db = await openVideoAssetStore();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction('videos', 'readwrite');
    transaction.objectStore('videos').put(blob, id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  db.close();
}

async function readVideoAsset(id) {
  const db = await openVideoAssetStore();
  const blob = await new Promise((resolve, reject) => {
    const request = db.transaction('videos', 'readonly').objectStore('videos').get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob;
}

export default function VideoWorkspace({ template, onUpdate, onBackToIdeas, providerStatus = [] }) {
  const [videoUrl, setVideoUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const savedVideo = template.videoSettings || {};
  const video = {
    model: savedVideo.model || 'gemini-omni-1.2-flash',
    channels: Array.isArray(savedVideo.channels) ? savedVideo.channels : ['instagram-reels'],
    duration: Number.isFinite(Number(savedVideo.duration)) ? Number(savedVideo.duration) : 8,
    maxSpendUsd: Number.isFinite(Number(savedVideo.maxSpendUsd)) ? Number(savedVideo.maxSpendUsd) : 1.25,
    visualPrompt: savedVideo.visualPrompt || '',
    aspectRatio: ['9:16', '16:9'].includes(savedVideo.aspectRatio) ? savedVideo.aspectRatio : '9:16',
    resolution: Object.hasOwn(VIDEO_RATES_PER_SECOND, savedVideo.resolution) ? savedVideo.resolution : '720p',
  };
  const setVideo = (updates) => onUpdate({ videoSettings: { ...video, ...updates } });
  const googleConnected = Boolean(providerStatus.find((provider) => provider.id === 'google')?.connected);
  const connectedModels = MODELS.filter((model) => model.id === 'gemini-omni-1.2-flash' && googleConnected);
  const effectiveModel = connectedModels.some((model) => model.id === video.model) ? video.model : connectedModels[0]?.id || '';
  const selectedModel = MODELS.find((model) => model.id === effectiveModel) || MODELS[0];
  const estimateUsd = useMemo(() => video.duration * (VIDEO_RATES_PER_SECOND[video.resolution] || VIDEO_RATES_PER_SECOND['720p']), [video.duration, video.resolution]);
  const hasScript = Boolean(template.ideaBoard?.script?.trim());

  useEffect(() => {
    if (effectiveModel && video.model !== effectiveModel) setVideo({ model: effectiveModel });
  }, [effectiveModel, video.model]);

  useEffect(() => {
    let cancelled = false;
    const assetId = template.videoJob?.assetId;
    if (!assetId) return undefined;
    readVideoAsset(assetId).then((blob) => {
      if (!cancelled && blob) setVideoUrl(URL.createObjectURL(blob));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [template.id, template.videoJob?.assetId]);

  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);

  const generateVideo = async () => {
    setConfirmOpen(false);
    setError('');
    setGenerating(true);
    const style = template.styleVault || {};
    const prompt = [
      `Campaign: ${template.title}.`,
      template.description && `Campaign brief: ${template.description}`,
      `Script: ${template.ideaBoard?.script || ''}`,
      video.visualPrompt && `Visual direction: ${video.visualPrompt}`,
      `Brand style: ${style.visualStyle || 'Use clean, polished social creative.'}`,
      `Brand voice: ${style.voice || 'Clear and human.'}`,
      `Brand colors: ${style.colorCues || 'Follow the selected template references.'}`,
      'Create a cohesive, short-form social video. Do not render readable text into the frames; leave space for captions and overlays to be added in editing.',
    ].filter(Boolean).join('\n\n');
    onUpdate({ videoJob: { status: 'generating', createdAt: new Date().toISOString(), model: video.model, duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, channels: video.channels, estimatedCostUsd: estimateUsd } });
    try {
      const response = await fetch('/api/generate-video', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, maxSpendUsd: Number(video.maxSpendUsd) }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'Video generation failed.');
      }
      const blob = await response.blob();
      if (!blob.type.startsWith('video/')) throw new Error('The provider response was not a video file.');
      const nextUrl = URL.createObjectURL(blob);
      setVideoUrl((current) => { if (current) URL.revokeObjectURL(current); return nextUrl; });
      const assetId = `video-${template.id}`;
      let persisted = true;
      try { await storeVideoAsset(assetId, blob); } catch { persisted = false; }
      onUpdate({ videoJob: { status: 'completed', createdAt: new Date().toISOString(), model: video.model, duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, channels: video.channels, estimatedCostUsd: estimateUsd, mimeType: blob.type, sizeBytes: blob.size, ...(persisted ? { assetId } : {}) } });
      if (!persisted) setError('Video generated, but browser storage was unavailable. Download the MP4 now to keep it.');
    } catch (generationError) {
      setError(generationError.message);
      onUpdate({ videoJob: { status: 'failed', createdAt: new Date().toISOString(), model: video.model, duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, channels: video.channels, estimatedCostUsd: estimateUsd, error: generationError.message } });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">{template.code} · {template.title}</p><h1 className="mt-1 text-2xl font-bold">Create Video</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Generate a real short-form clip from the approved script and this template’s visual style.</p></div><button onClick={onBackToIdeas} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">← Back to Idea Board</button></header>
      {!hasScript && <div className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-xs text-amber-100/80">Generate a script in Idea Board before creating the video. The script is sent to Gemini with this template’s visual and voice direction.</div>}
      {hasScript && <section className="space-y-2 rounded-xl border border-[#10B981]/20 bg-[#10B981]/5 p-4"><label htmlFor="video-script" className="text-xs font-semibold text-emerald-100">Script to animate</label><textarea id="video-script" rows={5} value={template.ideaBoard.script} onChange={(event) => onUpdate({ ideaBoard: { ...template.ideaBoard, script: event.target.value } })} className="w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-xs leading-relaxed text-white/80 focus:border-[#10B981] focus:outline-none" /><p className="text-[10px] text-white/40">Edit the script before rendering. This will guide the visuals, but the model does not place exact captions into the video.</p></section>}
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
          <div><h2 className="text-sm font-semibold">Output and model</h2><p className="mt-1 text-xs text-white/45">Models are available when their workspace provider is connected. Your model preference is saved with this template.</p></div>
          <label className="block text-xs text-white/65">Video model<select value={effectiveModel} onChange={(event) => setVideo({ model: event.target.value })} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none"><option value="" disabled>{googleConnected ? 'Choose a connected model' : 'Connect a provider in AI Providers'}</option>{MODELS.map((model) => <option value={model.id} key={model.id} disabled={!connectedModels.some((connected) => connected.id === model.id)}>{model.name} — {googleConnected && model.id === 'gemini-omni-1.2-flash' ? 'Connected · paid API' : 'Not connected'}</option>)}</select></label>
          <label className="block text-xs text-white/65">Visual direction<textarea rows={4} value={video.visualPrompt || ''} onChange={(event) => setVideo({ visualPrompt: event.target.value })} placeholder="Describe the shots, movement, setting, lighting, and graphics. The selected template style guides this prompt." className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label>
          <div><div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-semibold text-white/75">Clip length</h3><span className="font-mono text-xs text-white/55">{video.duration}s</span></div><input aria-label="Video duration in seconds" type="range" min="3" max="15" step="1" value={video.duration} onChange={(event) => setVideo({ duration: Number(event.target.value) })} className="w-full accent-[#10B981]" /><div className="flex justify-between text-[10px] text-white/35"><span>3 sec</span><span>15 sec</span></div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset><legend className="text-xs font-semibold text-white/75">Frame shape</legend><div className="mt-2 grid grid-cols-2 gap-2">{[['9:16', 'Portrait'], ['16:9', 'Landscape']].map(([ratio, label]) => <button type="button" key={ratio} onClick={() => setVideo({ aspectRatio: ratio })} className={`rounded-lg border px-3 py-3 text-left transition ${video.aspectRatio === ratio ? 'border-[#10B981]/60 bg-[#10B981]/10' : 'border-white/10 bg-[#1F1F1F] hover:border-white/25'}`}><span className="block text-xs font-semibold">{label}</span><span className="mt-1 block font-mono text-[10px] text-white/45">{ratio}</span></button>)}</div></fieldset>
            <label className="block text-xs font-semibold text-white/75">Resolution<select value={video.resolution} onChange={(event) => setVideo({ resolution: event.target.value })} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none"><option value="360p">360p · draft</option><option value="720p">720p · recommended</option><option value="1080p">1080p · higher cost</option></select></label>
          </div>
          <div className="space-y-3"><div><h3 className="text-xs font-semibold text-white/75">Target channels</h3><p className="mt-1 text-[10px] text-white/40">Use portrait for Reels, TikTok, and Shorts. The model supports portrait or landscape; square output is not available.</p></div><div className="grid gap-2 sm:grid-cols-2">{CHANNELS.map((channel) => { const Icon = channel.icon; const checked = video.channels.includes(channel.id); return <label key={channel.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${checked ? 'border-[#10B981]/60 bg-[#10B981]/10' : 'border-white/10 bg-[#1F1F1F] hover:border-white/25'}`}><input type="checkbox" checked={checked} onChange={(event) => setVideo({ channels: event.target.checked ? [...video.channels, channel.id] : video.channels.filter((item) => item !== channel.id) })} className="accent-[#10B981]" /><Icon className={`h-4 w-4 ${checked ? 'text-[#10B981]' : 'text-white/45'}`} /><span className="min-w-0 flex-1 text-xs font-medium">{channel.label}</span></label>; })}</div></div>
        </div>
        <aside className="space-y-5">
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><h2 className="text-sm font-semibold">Spend limit</h2><p className="mt-1 text-xs text-white/45">Gemini video generation is paid. Confirm the estimate before every render.</p></div><div className="rounded-xl border border-white/10 bg-[#1F1F1F] p-4"><div className="flex items-center justify-between text-xs"><span className="text-white/55">Estimated generation cost</span><span className="font-mono text-emerald-300">~${estimateUsd.toFixed(2)}</span></div><div className="mt-2 text-[10px] text-white/35">${VIDEO_RATES_PER_SECOND[video.resolution].toFixed(3)}/sec × {video.duration}s · estimate, USD</div></div><label className="block text-xs text-white/65">Maximum spend per clip <span className="float-right font-mono text-white/80">${Number(video.maxSpendUsd).toFixed(2)}</span><input aria-label="Maximum spend in USD" type="range" min="0.25" max="5" step="0.25" value={video.maxSpendUsd} onChange={(event) => setVideo({ maxSpendUsd: Number(event.target.value) })} className="mt-3 w-full accent-[#10B981]" /></label><div className="rounded-lg border border-[#224b55]/40 bg-[#224b55]/15 p-3"><p className="text-xs font-semibold text-white/80">Before you generate</p><p className="mt-1 text-[10px] leading-relaxed text-white/50">A confirmation shows the estimated cost. The server also checks the clip limit before calling Google. This prototype can’t enforce an account-wide daily budget.</p></div></div>
          <div className="rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div className="mb-3 flex items-center gap-2"><Smartphone className="h-4 w-4 text-[#10B981]" /><h2 className="text-sm font-semibold">Frame preview</h2></div><div className={`mx-auto flex ${video.aspectRatio === '16:9' ? 'aspect-video max-w-sm' : 'aspect-[9/16] max-h-64'} items-center justify-center overflow-hidden rounded-lg border border-dashed border-white/20 bg-[#1F1F1F]`}>{videoUrl ? <video src={videoUrl} controls className="h-full w-full object-contain" /> : generating ? <div className="flex flex-col items-center gap-3 text-center"><LoaderCircle className="h-7 w-7 animate-spin text-[#10B981]" /><span className="px-4 text-xs text-white/55">Generating your clip… this may take a few minutes.</span></div> : <Film className="h-7 w-7 text-white/25" />}</div>{videoUrl && <a href={videoUrl} download={`${template.title.trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-clip.mp4`} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/5"><Download className="h-3.5 w-3.5" />Download MP4</a>}<p className="mt-3 text-center text-[10px] text-white/40">{video.aspectRatio} · {video.resolution}</p></div>
        </aside>
      </div>
      {error && <div role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 px-4 py-3 text-xs text-rose-200">{error}</div>}
      {!googleConnected && <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#262626] p-4"><div><p className="text-xs font-semibold">No video provider connected</p><p className="mt-1 text-[10px] text-white/45">Connect Google Gemini in workspace AI Providers to enable generation.</p></div><button onClick={() => window.dispatchEvent(new CustomEvent('technergy:navigate', { detail: 'ai-providers' }))} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Open AI Providers</button></div>}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#262626] p-4"><div><p className="text-xs font-semibold">{selectedModel.name}</p><p className="mt-1 text-[10px] text-white/45">{googleConnected ? selectedModel.note : 'Connect a provider to enable this model'} · {video.channels.length} destination{video.channels.length === 1 ? '' : 's'}</p></div><button onClick={() => { setError(''); setConfirmOpen(true); }} disabled={!googleConnected || !effectiveModel || !hasScript || !video.channels.length || estimateUsd > Number(video.maxSpendUsd) || generating} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40">{generating ? <><LoaderCircle className="h-3.5 w-3.5 animate-spin" />Generating…</> : <><Play className="h-3.5 w-3.5" />Generate video · ~${estimateUsd.toFixed(2)}</>}</button></div>
      {videoUrl && <p className="text-[10px] text-white/35">Video preview is available for this session. Download the MP4 to keep a copy; media storage will be added with the backend.</p>}
      {confirmOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="confirm-video-title"><section className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-6 shadow-2xl"><div><h2 id="confirm-video-title" className="text-lg font-bold">Confirm paid generation</h2><p className="mt-2 text-sm leading-relaxed text-white/60">Generate a {video.duration}-second {video.aspectRatio} clip with {selectedModel.name} at {video.resolution}. Estimated cost: <strong className="text-white">${estimateUsd.toFixed(2)} USD</strong>.</p></div><p className="text-xs text-white/40">Google bills video generation separately. The final charge can vary with provider billing. Your configured clip cap is ${Number(video.maxSpendUsd).toFixed(2)}.</p><div className="flex justify-end gap-2 border-t border-white/10 pt-4"><button onClick={() => setConfirmOpen(false)} className="rounded-lg px-4 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Cancel</button><button onClick={generateVideo} className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#101719] hover:bg-emerald-400">Confirm and generate</button></div></section></div>}
    </section>
  );
}
