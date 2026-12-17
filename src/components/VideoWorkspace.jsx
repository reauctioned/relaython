import React, { useEffect, useMemo, useState } from 'react';
import { Download, Film, Instagram, Layers3, LoaderCircle, Music2, Play, Smartphone, Youtube } from 'lucide-react';
import { readVideoAsset, storeVideoAsset } from '../lib/mediaAssets';
import { loadTemplateBrandInputs } from '../lib/brandAssets';
import { getLocalVideoSceneSettings, renderHtmlMp4 } from '../lib/localVideoSample';
import BrandConsistencyReview from './BrandConsistencyReview';

async function renderLocalSample({ title, script, prompt, style, duration, aspectRatio }) {
  const canvas = document.createElement('canvas');
  canvas.width = aspectRatio === '9:16' ? 360 : 640;
  canvas.height = aspectRatio === '9:16' ? 640 : 360;
  const context = canvas.getContext('2d');
  if (!context || !canvas.captureStream || typeof MediaRecorder === 'undefined') throw new Error('This browser does not support local sample video rendering. Try the latest Chrome or Edge.');
  const stream = canvas.captureStream(24);
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error('This browser cannot encode a sample video. Try the latest Chrome or Edge.');
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks = [];
  recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
  const done = new Promise((resolve, reject) => { recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType })); recorder.onerror = () => reject(new Error('The browser could not encode the sample video.')); });
  const frames = Math.max(3, Math.ceil(duration * 24));
  const heading = (title || 'Campaign sample').slice(0, 72);
  const scriptText = (script.replace(/[#*_`]/g, '').split('\n').find((line) => line.trim()) || prompt || style || 'A polished campaign begins with one clear idea.').slice(0, 120);
  recorder.start();
  for (let frame = 0; frame < frames; frame += 1) {
    const progress = frame / frames;
    const w = canvas.width;
    const h = canvas.height;
    const gradient = context.createLinearGradient(0, h * progress, w, h * (1 - progress));
    gradient.addColorStop(0, '#111827');
    gradient.addColorStop(0.52, '#224b55');
    gradient.addColorStop(1, '#0b0f17');
    context.fillStyle = gradient;
    context.fillRect(0, 0, w, h);
    context.globalAlpha = 0.22;
    context.fillStyle = '#10B981';
    context.beginPath();
    context.arc(w * (0.15 + progress * 0.7), h * 0.22, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    context.fillStyle = '#ffd34d';
    context.fillRect(w * 0.09, h * 0.12, w * 0.12, 5);
    context.fillStyle = '#ffffff';
    context.font = `700 ${Math.round(w * 0.065)}px Arial`;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    const words = heading.split(/\s+/);
    let line = '';
    let y = h * 0.22;
    const maxWidth = w * 0.82;
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (context.measureText(candidate).width > maxWidth && line) { context.fillText(line, w * 0.09, y); y += w * 0.085; line = word; }
      else line = candidate;
    }
    if (line) context.fillText(line, w * 0.09, y);
    context.fillStyle = 'rgba(255,255,255,.76)';
    context.font = `400 ${Math.round(w * 0.034)}px Arial`;
    const excerpt = scriptText.length > 72 ? `${scriptText.slice(0, 69)}…` : scriptText;
    const excerptWords = excerpt.split(/\s+/);
    let excerptLine = '';
    y += h * 0.11;
    for (const word of excerptWords) {
      const candidate = excerptLine ? `${excerptLine} ${word}` : word;
      if (context.measureText(candidate).width > maxWidth && excerptLine) { context.fillText(excerptLine, w * 0.09, y); y += w * 0.05; excerptLine = word; }
      else excerptLine = candidate;
    }
    if (excerptLine) context.fillText(excerptLine, w * 0.09, y);
    context.fillStyle = 'rgba(255,255,255,.48)';
    context.font = `600 ${Math.round(w * 0.024)}px Arial`;
    context.fillText('TECHNERGY  ·  FREE SAMPLE RENDER', w * 0.09, h * 0.9);
    await new Promise((resolve) => setTimeout(resolve, 1000 / 24));
  }
  recorder.stop();
  stream.getTracks().forEach((track) => track.stop());
  return done;
}

const CHANNELS = [
  { id: 'instagram-reels', label: 'Instagram Reels', icon: Instagram },
  { id: 'facebook-reels', label: 'Facebook Reels', icon: Layers3 },
  { id: 'tiktok', label: 'TikTok', icon: Music2 },
  { id: 'youtube-shorts', label: 'YouTube Shorts', icon: Youtube },
];

const MODELS = [
  { id: 'local-html-mp4', name: 'Local motion graphics · MP4', note: 'Free · deterministic · no AI API' },
  { id: 'local-sample-renderer', name: 'Local sample renderer', note: 'Free · no API · sample only' },
  { id: 'gemini-omni-1.2-flash', name: 'Gemini Omni 1.2 Flash', note: 'Connected · paid API' },
  { id: 'runway-gen4-turbo', name: 'Runway Gen-4 Turbo', note: 'Not connected yet' },
  { id: 'open-model', name: 'Open video model', note: 'Provider varies · not connected yet' },
];

const VIDEO_RATES_PER_SECOND = { '360p': 0.023, '720p': 0.07, '1080p': 0.104 };
const MAX_VIDEO_DURATION = 20;
const MAX_GEMINI_VIDEO_DURATION = 15;

function inferDurationFromScript(script) {
  const text = String(script || '');
  const durationLabel = text.match(/\b(?:total\s+)?(?:duration|runtime|run time|length)\s*(?:is|:|of|=)?\s*(\d{1,2})\s*(?:seconds?|secs?|s)\b/i);
  if (durationLabel) return Math.max(3, Math.min(MAX_VIDEO_DURATION, Number(durationLabel[1])));
  const range = text.match(/\b(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*(?:seconds?|secs?)\b/i);
  if (range) return Math.max(3, Math.min(MAX_VIDEO_DURATION, Number(range[2])));
  const explicit = text.match(/\b(?:duration|runtime|run time|length)\s*(?:is|:)?\s*(\d{1,2})\s*(?:-\s*)?(?:seconds?|secs?|s)\b/i)
    || text.match(/\b(\d{1,2})\s*-\s*(?:seconds?|secs?)\b/i)
    || text.match(/\b(\d{1,2})\s*(?:seconds?|secs?)\b/i);
  if (explicit) return Math.max(3, Math.min(MAX_VIDEO_DURATION, Number(explicit[1])));
  const timelineRanges = [...text.matchAll(/((?:\d{1,2}:)?\d{1,2}:\d{2})\s*[–-]\s*((?:\d{1,2}:)?\d{1,2}:\d{2})/g)];
  if (timelineRanges.length) {
    const end = timelineRanges[timelineRanges.length - 1][2].split(':').map(Number).reduce((total, part) => total * 60 + part, 0);
    if (end > 0) return Math.max(3, Math.min(MAX_VIDEO_DURATION, end));
  }
  return null;
}

export default function VideoWorkspace({ template, onUpdate, onBackToIdeas, onReviewToPreview, providerStatus = [] }) {
  const [videoUrl, setVideoUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const savedVideo = template.videoSettings || {};
  const video = {
    model: savedVideo.model || 'gemini-omni-1.2-flash',
    channels: Array.isArray(savedVideo.channels) ? savedVideo.channels : ['instagram-reels'],
    duration: Math.max(3, Math.min(MAX_VIDEO_DURATION, Number.isFinite(Number(savedVideo.duration)) ? Number(savedVideo.duration) : 8)),
    durationSourceScript: savedVideo.durationSourceScript || '',
    maxSpendUsd: Number.isFinite(Number(savedVideo.maxSpendUsd)) ? Number(savedVideo.maxSpendUsd) : 1.25,
    visualPrompt: savedVideo.visualPrompt || '',
    aspectRatio: ['9:16', '16:9'].includes(savedVideo.aspectRatio) ? savedVideo.aspectRatio : '9:16',
    resolution: Object.hasOwn(VIDEO_RATES_PER_SECOND, savedVideo.resolution) ? savedVideo.resolution : '720p',
  };
  const setVideo = (updates) => onUpdate({ videoSettings: { ...video, ...updates } });
  const googleConnected = Boolean(providerStatus.find((provider) => provider.id === 'google')?.connected);
  const connectedModels = MODELS.filter((model) => ['local-html-mp4', 'local-sample-renderer'].includes(model.id) || (model.id === 'gemini-omni-1.2-flash' && googleConnected));
  const effectiveModel = connectedModels.some((model) => model.id === video.model) ? video.model : connectedModels[0]?.id || '';
  const selectedModel = MODELS.find((model) => model.id === effectiveModel) || MODELS[0];
  const isHtmlMp4 = effectiveModel === 'local-html-mp4';
  const isLocalSample = isHtmlMp4 || effectiveModel === 'local-sample-renderer';
  const estimateUsd = useMemo(() => isLocalSample ? 0 : video.duration * (VIDEO_RATES_PER_SECOND[video.resolution] || VIDEO_RATES_PER_SECOND['720p']), [isLocalSample, effectiveModel, video.duration, video.resolution]);
  const hasScript = Boolean(template.ideaBoard?.script?.trim());
  const currentScript = template.ideaBoard?.script?.trim() || '';
  const inferredDuration = inferDurationFromScript(currentScript);

  useEffect(() => {
    if (effectiveModel && video.model !== effectiveModel) setVideo({ model: effectiveModel });
  }, [effectiveModel, video.model]);

  useEffect(() => {
    if (!currentScript || !inferredDuration || video.durationSourceScript === currentScript) return;
    setVideo({ duration: inferredDuration, durationSourceScript: currentScript });
  }, [currentScript, inferredDuration, video.durationSourceScript]);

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
    onUpdate({ videoJob: { status: 'generating', createdAt: new Date().toISOString(), model: video.model, duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, channels: video.channels, estimatedCostUsd: estimateUsd }, publishResult: null, publishReview: { status: 'needs-review' }, pendingScheduledPost: null });
    const style = template.styleVault || {};
    if (isLocalSample) {
      try {
        const palette = (style.colorPalette || []).map((color) => color.hex).filter((color) => /^#[0-9a-f]{6}$/i.test(color));
        const blob = isHtmlMp4
          ? await renderHtmlMp4({ ...getLocalVideoSceneSettings(template), title: template.title, script: template.ideaBoard?.script || '', prompt: video.visualPrompt, visualStyle: style.visualStyle || '', tagline: style.preferredPhrases || '', brandColors: palette, duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution })
          : await renderLocalSample({ title: template.title, script: template.ideaBoard?.script || '', prompt: video.visualPrompt, style: style.visualStyle || '', duration: video.duration, aspectRatio: video.aspectRatio });
        const nextUrl = URL.createObjectURL(blob);
        setVideoUrl((current) => { if (current) URL.revokeObjectURL(current); return nextUrl; });
        const assetId = `video-${template.id}`;
        let persisted = true;
        try { await storeVideoAsset(assetId, blob); } catch { persisted = false; }
        const completedJob = { id: `video-${Date.now()}`, status: 'completed', createdAt: new Date().toISOString(), model: isHtmlMp4 ? 'Local deterministic HTML scene · MP4 · not AI generated' : 'Local sample renderer · not AI generated', duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, channels: video.channels, estimatedCostUsd: 0, mimeType: blob.type, sizeBytes: blob.size, isSample: true, ...(persisted ? { assetId } : {}) };
        onUpdate({ videoJob: completedJob, videoEvents: [...(template.videoEvents || []), completedJob].slice(-100) });
        if (!persisted) setError('Sample rendered, but browser storage was unavailable. Download the video now to keep it.');
      } catch (renderError) {
        setError(renderError.message || 'Could not render the local sample.');
        const failedJob = { id: `video-${Date.now()}`, status: 'failed', createdAt: new Date().toISOString(), model: 'Local sample renderer', duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, channels: video.channels, estimatedCostUsd: 0, error: renderError.message };
        onUpdate({ videoJob: failedJob, videoEvents: [...(template.videoEvents || []), failedJob].slice(-100) });
      } finally { setGenerating(false); }
      return;
    }
    const prompt = [
      `Campaign: ${template.title}.`,
      template.description && `Campaign brief: ${template.description}`,
      `Script: ${template.ideaBoard?.script || ''}`,
      video.visualPrompt && video.visualPrompt.trim() !== currentScript && `Visual direction: ${video.visualPrompt}`,
      `Brand style: ${style.visualStyle || 'Use clean, polished social creative.'}`,
      style.brandRead ? `Detected brand character: ${style.brandRead}` : '',
      style.audienceFit ? `Audience direction: ${style.audienceFit}` : '',
      `Brand voice: ${style.voice || 'Clear and human.'}`,
      `Brand colors: ${style.colorCues || 'Follow the selected template references.'}`,
      Array.isArray(style.colorPalette) && style.colorPalette.length ? `Brand palette: ${style.colorPalette.map((color) => `${color.name} ${color.hex} (${color.role || 'brand color'})`).join(', ')}.` : '',
      style.logoAssetId ? 'A brand logo image is attached. Use the exact supplied mark and preserve its proportions and colors.' : '',
      style.referenceImageAssetId ? 'A sample campaign image is attached as visual guidance. Match its visual language without copying its content.' : '',
      'Create a cohesive, short-form social video. Do not render readable text into the frames; leave space for captions and overlays to be added in editing.',
    ].filter(Boolean).join('\n\n');
    try {
      const brandAssets = await loadTemplateBrandInputs(template);
      const response = await fetch('/api/generate-video', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, maxSpendUsd: Number(video.maxSpendUsd), brandAssets }),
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
      const completedJob = { id: `video-${Date.now()}`, status: 'completed', createdAt: new Date().toISOString(), model: video.model, duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, channels: video.channels, estimatedCostUsd: estimateUsd, mimeType: blob.type, sizeBytes: blob.size, ...(persisted ? { assetId } : {}) };
      onUpdate({ videoJob: completedJob, videoEvents: [...(template.videoEvents || []), completedJob].slice(-100) });
      if (!persisted) setError('Video generated, but browser storage was unavailable. Download the MP4 now to keep it.');
    } catch (generationError) {
      setError(generationError.message);
      const failedJob = { id: `video-${Date.now()}`, status: 'failed', createdAt: new Date().toISOString(), model: video.model, duration: video.duration, aspectRatio: video.aspectRatio, resolution: video.resolution, channels: video.channels, estimatedCostUsd: estimateUsd, error: generationError.message };
      onUpdate({ videoJob: failedJob, videoEvents: [...(template.videoEvents || []), failedJob].slice(-100) });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">{template.code} · {template.title}</p><h1 className="mt-1 text-2xl font-bold">Create Video</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Generate a real short-form clip from the approved script and this template’s visual style.</p></div><button onClick={onBackToIdeas} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">← Back to Idea Board</button></header>
      {!hasScript && !isLocalSample && <div className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-xs text-amber-100/80">Generate a script in Idea Board before creating the video. The script is sent to Gemini with this template’s visual and voice direction.</div>}
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
          <div><h2 className="text-sm font-semibold">Output and model</h2><p className="mt-1 text-xs text-white/45">Models are available when their workspace provider is connected. Your model preference is saved with this template.</p></div>
          <label className="block text-xs text-white/65">Video model<select value={effectiveModel} onChange={(event) => setVideo({ model: event.target.value })} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none">{MODELS.map((model) => <option value={model.id} key={model.id} disabled={!connectedModels.some((connected) => connected.id === model.id)}>{model.name} — {['local-html-mp4', 'local-sample-renderer'].includes(model.id) ? 'Free · local render' : googleConnected ? 'Connected · paid API' : 'Not connected'}</option>)}</select>{isHtmlMp4 && <span className="mt-1 block text-[10px] text-white/35">Renders a branded 2D motion graphic to MP4 with local Chrome/Edge and FFmpeg. No AI video API is used.</span>}</label>
          <label className="block text-xs text-white/65">Visual direction<textarea rows={4} value={video.visualPrompt || currentScript} onChange={(event) => setVideo({ visualPrompt: event.target.value })} placeholder="Describe the shots, movement, setting, lighting, and graphics. The selected template style guides this prompt." className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label>
          <div><div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-semibold text-white/75">Clip length</h3><span className="font-mono text-xs text-white/55">{video.duration}s</span></div><input aria-label="Video duration in seconds" type="range" min="3" max={MAX_VIDEO_DURATION} step="1" value={video.duration} onChange={(event) => setVideo({ duration: Number(event.target.value) })} className="w-full accent-[#10B981]" /><div className="flex justify-between text-[10px] text-white/35"><span>3 sec</span><span>{MAX_VIDEO_DURATION} sec</span></div>{inferredDuration && <p className="mt-2 text-[10px] text-emerald-200/75">Script timing detected: {inferredDuration}s. Adjust the slider if you want a different length.</p>}{!isLocalSample && video.duration > MAX_GEMINI_VIDEO_DURATION && <p role="status" className="mt-2 rounded-lg border border-amber-300/20 bg-amber-300/5 p-2.5 text-[10px] leading-relaxed text-amber-100/80">This slider supports up to {MAX_VIDEO_DURATION}s, but Gemini Omni currently generates up to {MAX_GEMINI_VIDEO_DURATION}s per clip. Lower the duration to {MAX_GEMINI_VIDEO_DURATION}s or switch to a free sample to preview longer timing.</p>}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset><legend className="text-xs font-semibold text-white/75">Frame shape</legend><div className="mt-2 grid grid-cols-2 gap-2">{[['9:16', 'Portrait'], ['16:9', 'Landscape']].map(([ratio, label]) => <button type="button" key={ratio} onClick={() => setVideo({ aspectRatio: ratio })} className={`rounded-lg border px-3 py-3 text-left transition ${video.aspectRatio === ratio ? 'border-[#10B981]/60 bg-[#10B981]/10' : 'border-white/10 bg-[#1F1F1F] hover:border-white/25'}`}><span className="block text-xs font-semibold">{label}</span><span className="mt-1 block font-mono text-[10px] text-white/45">{ratio}</span></button>)}</div></fieldset>
            <label className="block text-xs font-semibold text-white/75">Resolution<select value={video.resolution} onChange={(event) => setVideo({ resolution: event.target.value })} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none"><option value="360p">360p · draft</option><option value="720p">720p · recommended</option><option value="1080p">1080p · higher cost</option></select></label>
          </div>
          <div className="space-y-3"><div><h3 className="text-xs font-semibold text-white/75">Target channels</h3><p className="mt-1 text-[10px] text-white/40">Use portrait for Reels, TikTok, and Shorts. The model supports portrait or landscape; square output is not available.</p></div><div className="grid gap-2 sm:grid-cols-2">{CHANNELS.map((channel) => { const Icon = channel.icon; const checked = video.channels.includes(channel.id); return <label key={channel.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${checked ? 'border-[#10B981]/60 bg-[#10B981]/10' : 'border-white/10 bg-[#1F1F1F] hover:border-white/25'}`}><input type="checkbox" checked={checked} onChange={(event) => setVideo({ channels: event.target.checked ? [...video.channels, channel.id] : video.channels.filter((item) => item !== channel.id) })} className="accent-[#10B981]" /><Icon className={`h-4 w-4 ${checked ? 'text-[#10B981]' : 'text-white/45'}`} /><span className="min-w-0 flex-1 text-xs font-medium">{channel.label}</span></label>; })}</div></div>
        </div>
        <aside className="space-y-5">
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><h2 className="text-sm font-semibold">{isLocalSample ? 'Free sample mode' : 'Spend limit'}</h2><p className="mt-1 text-xs text-white/45">{isHtmlMp4 ? 'Renders a deterministic branded motion graphic to MP4 locally. No AI video API is used.' : isLocalSample ? 'Renders a simple local preview video so you can test review and upload flow. It is not AI generated.' : 'Gemini video generation is paid. Confirm the estimate before every render.'}</p></div><div className="rounded-xl border border-white/10 bg-[#1F1F1F] p-4"><div className="flex items-center justify-between text-xs"><span className="text-white/55">Estimated generation cost</span><span className="font-mono text-emerald-300">{isLocalSample ? 'Free' : `~$${estimateUsd.toFixed(2)}`}</span></div>{!isLocalSample && <div className="mt-2 text-[10px] text-white/35">${VIDEO_RATES_PER_SECOND[video.resolution].toFixed(3)}/sec × {video.duration}s · estimate, USD</div>}</div>{!isLocalSample && <label className="block text-xs text-white/65">Maximum spend per clip <span className="float-right font-mono text-white/80">${Number(video.maxSpendUsd).toFixed(2)}</span><input aria-label="Maximum spend in USD" type="range" min="0.25" max="5" step="0.25" value={video.maxSpendUsd} onChange={(event) => setVideo({ maxSpendUsd: Number(event.target.value) })} className="mt-3 w-full accent-[#10B981]" /></label>}<button type="button" disabled={(!isLocalSample && !googleConnected) || !effectiveModel || (!hasScript && !isLocalSample) || !video.channels.length || (!isLocalSample && video.duration > MAX_GEMINI_VIDEO_DURATION) || (!isLocalSample && estimateUsd > Number(video.maxSpendUsd)) || generating} onClick={() => isLocalSample ? generateVideo() : (setError(''), setConfirmOpen(true))} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-3 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40">{generating ? <><LoaderCircle className="h-4 w-4 animate-spin" />Generating…</> : <><Play className="h-4 w-4" />{isHtmlMp4 ? 'Render MP4 sample' : isLocalSample ? 'Render free sample' : `Generate video · ~$${estimateUsd.toFixed(2)}`}</>}</button>{!googleConnected && !isLocalSample && <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('technergy:navigate', { detail: 'ai-providers' }))} className="w-full rounded-lg border border-white/10 px-3 py-2 text-xs text-white/65 hover:bg-white/5">Configure AI provider</button>}</div>
          <div className="rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div className="mb-3 flex items-center gap-2"><Smartphone className="h-4 w-4 text-[#10B981]" /><h2 className="text-sm font-semibold">Frame preview</h2></div><div className={`mx-auto flex ${video.aspectRatio === '16:9' ? 'aspect-video max-w-sm' : 'aspect-[9/16] max-h-64'} items-center justify-center overflow-hidden rounded-lg border border-dashed border-white/20 bg-[#1F1F1F]`}>{videoUrl ? <video src={videoUrl} controls className="h-full w-full object-contain" /> : generating ? <div className="flex flex-col items-center gap-3 text-center"><LoaderCircle className="h-7 w-7 animate-spin text-[#10B981]" /><span className="px-4 text-xs text-white/55">Generating your clip… this may take a few minutes.</span></div> : <Film className="h-7 w-7 text-white/25" />}</div>{videoUrl && <><BrandConsistencyReview template={template} assetId={template.videoJob?.id || `video-${template.id}`} mediaLabel="video" onUpdate={onUpdate} /><a href={videoUrl} download={`${template.title.trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-clip.mp4`} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/5"><Download className="h-3.5 w-3.5" />Download MP4</a></>}<p className="mt-3 text-center text-[10px] text-white/40">{video.aspectRatio} · {video.resolution}</p></div>
        </aside>
      </div>
      {error && <div role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 px-4 py-3 text-xs text-rose-200">{error}</div>}
      {!googleConnected && !isLocalSample && <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#262626] p-4"><div><p className="text-xs font-semibold">No video provider connected</p><p className="mt-1 text-[10px] text-white/45">Connect Google Gemini in workspace AI Providers to enable AI generation.</p></div><button onClick={() => window.dispatchEvent(new CustomEvent('technergy:navigate', { detail: 'ai-providers' }))} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Open AI Providers</button></div>}
      {videoUrl && <p className="text-[10px] text-white/35">The MP4 is saved in this browser for this template. Download a copy for use outside this device.</p>}
      {videoUrl && <button onClick={onReviewToPreview} className="inline-flex items-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-2.5 text-xs font-semibold text-emerald-100 hover:bg-[#10B981]/15">Continue to media review →</button>}
      {confirmOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="confirm-video-title"><section className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-6 shadow-2xl"><div><h2 id="confirm-video-title" className="text-lg font-bold">Confirm paid generation</h2><p className="mt-2 text-sm leading-relaxed text-white/60">Generate a {video.duration}-second {video.aspectRatio} clip with {selectedModel.name} at {video.resolution}. Estimated cost: <strong className="text-white">${estimateUsd.toFixed(2)} USD</strong>.</p></div><p className="text-xs text-white/40">Google bills video generation separately. The final charge can vary with provider billing. Your configured clip cap is ${Number(video.maxSpendUsd).toFixed(2)}.</p><div className="flex justify-end gap-2 border-t border-white/10 pt-4"><button onClick={() => setConfirmOpen(false)} className="rounded-lg px-4 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Cancel</button><button onClick={generateVideo} className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#101719] hover:bg-emerald-400">Confirm and generate</button></div></section></div>}
    </section>
  );
}
