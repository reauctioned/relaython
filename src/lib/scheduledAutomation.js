import { readImageAsset, readVideoAsset, storeImageAsset, storeVideoAsset } from './mediaAssets';
import { convertToPng, createLocalSample } from './localImageSample';
import { loadTemplateBrandInputs } from './brandAssets';
import { getLocalVideoSceneSettings, renderLocalSample, renderHtmlMp4 } from './localVideoSample';

const RATES = { '360p': 0.023, '720p': 0.07, '1080p': 0.104 };
const WEEK = 7 * 24 * 60 * 60 * 1000;

function nextSlot(slot, postsPerWeek, postingTimes = [], now = Date.now()) {
  const interval = WEEK / Math.max(1, Number(postsPerWeek) || 1);
  const previous = new Date(slot).getTime();
  const times = [...new Set((Array.isArray(postingTimes) && postingTimes.length ? postingTimes : []).filter((time) => /^\d{2}:\d{2}$/.test(time)))].sort();
  if (times.length) {
    const target = previous + interval;
    let best = 0;
    let distance = Number.POSITIVE_INFINITY;
    for (let offset = 0; offset <= 14; offset += 1) {
      for (const time of times) {
        const [hours, minutes] = time.split(':').map(Number);
        const candidate = new Date(previous);
        candidate.setDate(candidate.getDate() + offset);
        candidate.setHours(hours, minutes, 0, 0);
        const timestamp = candidate.getTime();
        if (timestamp <= previous || timestamp <= now) continue;
        const candidateDistance = Math.abs(timestamp - target);
        if (candidateDistance < distance) { best = timestamp; distance = candidateDistance; }
      }
    }
    if (best) return new Date(best).toISOString();
  }
  let next = previous + interval;
  while (next <= now) next += interval;
  return new Date(next).toISOString();
}

function append(list, event, limit = 100) {
  return [...(Array.isArray(list) ? list : []), event].slice(-limit);
}

function automationEvent(mode, status, scheduledFor, mediaType, detail = '') {
  const labels = {
    preparing: 'Scheduled campaign started',
    'awaiting-approval': 'Hybrid campaign ready for approval',
    publishing: 'Scheduled campaign is publishing',
    published: mode === 'ai' ? 'AI campaign published automatically' : 'Scheduled campaign published',
    failed: 'Scheduled campaign failed',
    skipped: 'Scheduled slot skipped',
  };
  return { id: `automation-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, mode, status, title: labels[status] || 'Scheduled campaign updated', timestamp: new Date().toISOString(), scheduledFor, mediaType, detail };
}

function appendAutomation(template, ...events) {
  return events.reduce((list, event) => append(list, event), template.automationEvents || []);
}

function pickCaption(script, fallback) {
  const found = script.match(/(?:social\s+)?(?:post\s+)?caption\s*[:\-]\s*([\s\S]*?)(?=\n\s*(?:hashtags?|call\s+to\s+action|cta)\s*[:\-]|$)/i)?.[1]?.trim();
  const separateHashtags = script.match(/hashtags?\s*[:\-]\s*([^\n]+)/i)?.[1] || '';
  const caption = found || fallback || '';
  const hashtags = [...new Set([...(caption.match(/#[\w]+/g) || []), ...(separateHashtags.match(/#[\w]+/g) || [])])];
  const text = caption.replace(/#[\w]+/g, ' ').replace(/\s+/g, ' ').trim();
  return [text, hashtags.join(' ')].filter(Boolean).join('\n\n').slice(0, 2200);
}

async function readJson(response) {
  return response.json().catch(() => ({}));
}

function reportProgress(onProgress, phase) {
  onProgress?.({ phase, updatedAt: new Date().toISOString() });
}

async function prepareCampaign(template, slotAt, onProgress) {
  const schedule = template.automationSchedule || {};
  const imageCampaign = ['hybrid', 'ai'].includes(template.automationMode) && schedule.mediaType === 'image';
  const destinations = Array.isArray(schedule.destinations) && schedule.destinations.length ? schedule.destinations : ['facebook'];
  if (imageCampaign && destinations.includes('youtube')) throw new Error('YouTube publishing requires a video. Remove YouTube or change the campaign media to video.');
  const localSampleImage = template.automationMode === 'hybrid' && imageCampaign && template.imageSettings?.model === 'local-sample-renderer';
  if (template.automationMode === 'ai' && imageCampaign && template.imageSettings?.model === 'local-sample-renderer') throw new Error('AI mode needs the connected Gemini image model; local sample images are for Hybrid testing only.');
  const localVideoModel = !imageCampaign ? template.videoSettings?.model : '';
  const localSampleVideo = ['local-sample-renderer', 'local-html-mp4'].includes(localVideoModel);
  reportProgress(onProgress, 'trends');
  if (!destinations.length || destinations.some((id) => !['facebook', 'youtube'].includes(id))) throw new Error('Select at least one supported social destination for this campaign.');
  if (destinations.includes('facebook')) {
    const metaResponse = await fetch('/api/meta/status', { cache: 'no-store' });
    const meta = await readJson(metaResponse);
    if (!meta.connected || !template.publishPageId || !meta.pages?.some((page) => page.id === template.publishPageId)) throw new Error('Connect Meta and select a Facebook Page before turning on automated campaign preparation.');
  }
  if (destinations.includes('youtube')) {
    const youtubeResponse = await fetch('/api/youtube/status', { cache: 'no-store' });
    const youtube = await readJson(youtubeResponse);
    if (!youtube.connected) throw new Error('Connect YouTube before turning on automated campaign preparation.');
  }
  const videoSettings = template.videoSettings || {};
  const imageSettings = template.imageSettings || {};
  const brandAssets = await loadTemplateBrandInputs(template);
  const duration = Math.max(3, Math.min(localVideoModel === 'local-html-mp4' ? 20 : localVideoModel === 'local-sample-renderer' ? 20 : 15, Math.round(Number(videoSettings.duration) || 8)));
  const aspectRatio = imageCampaign
    ? (['1:1', '4:5', '9:16', '16:9', '4:3', '3:2'].includes(imageSettings.aspectRatio) ? imageSettings.aspectRatio : '1:1')
    : (['9:16', '16:9'].includes(videoSettings.aspectRatio) ? videoSettings.aspectRatio : '9:16');
  const resolution = imageCampaign
    ? (['512px', '1K', '2K'].includes(imageSettings.resolution) ? imageSettings.resolution : '1K')
    : (Object.hasOwn(RATES, videoSettings.resolution) ? videoSettings.resolution : '720p');
  const maxSpendUsd = imageCampaign ? Math.max(0, Number(imageSettings.maxSpendUsd) || 0.15) : Math.max(0, Number(videoSettings.maxSpendUsd) || 1.25);
  const estimatedCostUsd = localSampleImage || localSampleVideo ? 0 : imageCampaign ? ({ '512px': 0.045, '1K': 0.067, '2K': 0.101 }[resolution]) : duration * RATES[resolution];
  if (!localSampleImage && maxSpendUsd < estimatedCostUsd) throw new Error(`Per-${imageCampaign ? 'image' : 'video'} cap is below the estimated $${estimatedCostUsd.toFixed(3)} generation cost.`);
  const weeklyCap = Number(schedule.weeklySpendCapUsd) || 0;
  const estimatedWeekly = estimatedCostUsd * (Number(schedule.postsPerWeek) || 1);
  const recentEvents = imageCampaign ? (template.imageEvents || []) : (template.videoEvents || []);
  const recentSpend = recentEvents.filter((event) => event.status === 'completed' && Date.now() - new Date(event.createdAt).getTime() < WEEK).reduce((sum, event) => sum + (Number(event.estimatedCostUsd) || 0), 0);
  if (!localSampleImage && !localSampleVideo && (weeklyCap <= 0 || estimatedWeekly > weeklyCap || recentSpend + estimatedCostUsd > weeklyCap)) throw new Error(`Weekly generation estimate is $${estimatedWeekly.toFixed(2)} with $${recentSpend.toFixed(2)} already used, above the configured $${weeklyCap.toFixed(2)} weekly cap.`);
  const trendResponse = await fetch(`/api/trends?geo=${encodeURIComponent(schedule.region || 'NP')}`, { cache: 'no-store' });
  const trendData = await readJson(trendResponse);
  if (!trendResponse.ok) throw new Error(trendData.error || 'Could not collect current trend references.');
  reportProgress(onProgress, 'creative');
  const trendKeywords = [...new Set([...(trendData.items || []).slice(0, 3).map((item) => item.query), ...(template.trendKeywords || [])])].slice(0, 20);
  const campaignContext = [
    `Prepare the scheduled ${template.automationMode === 'hybrid' ? 'hybrid' : 'autonomous'} campaign for ${template.title}.`,
    `Campaign objective: ${template.description || 'Create a useful short-form campaign relevant to this brand.'}`,
    `Use these current search trends only as optional references and only when they are relevant: ${trendKeywords.join(', ') || 'No suitable trend references.'}`,
    imageCampaign
      ? 'Create a polished social image concept. Return a short concept title, a detailed ready-to-use image generation prompt, and a separate publish-ready social caption. Describe composition, subject, lighting, and mood; avoid long text rendered inside the image. Do not invent facts, trend statistics, or brand claims.'
      : 'Write a brand-safe short-form social video script with a concise hook and a separate, publish-ready social caption. Do not invent facts, trend statistics, or brand claims.',
    `Write one polished, natural caption in the brand voice. Use trend keywords only as inspiration when they clearly fit this campaign: never paste a raw search query, list keywords, or write phrases such as “Timely reference.” Turn a relevant topic into a concise, readable hashtag (for example, “car accident lawyer near me” may become #CarAccidentLawyer); skip any trend that does not fit. Finish the caption with 2–4 relevant hashtags. Include the complete caption and hashtags under one “Caption:” label.`,
  ].join('\n');
  let scriptResult;
  if (localSampleImage || localVideoModel === 'local-sample-renderer') {
    const sampleTag = String(template.title || 'Technergy').replace(/[^a-z0-9]/gi, '').slice(0, 24) || 'Technergy';
    scriptResult = { text: imageCampaign
      ? `Concept: ${template.title} campaign sample\nImage prompt: A clean social campaign visual about ${template.description || template.title}, with a clear focal point, balanced composition, and the selected brand colors.\nCaption: A fresh idea from ${template.title}. Explore what makes this story worth sharing. #${sampleTag} #FreshIdeas`
      : `Hook: ${template.title} in a fresh new light.\nVisual: A short branded motion sample about ${template.description || template.title}.\nCaption: Discover a fresh idea from ${template.title}. Follow along for more. #${sampleTag} #FreshIdeas`, model: 'local-sample-draft', usage: null };
  } else {
    const scriptStyle = template.styleVault || {};
    const compactScriptTemplate = {
      title: String(template.title || '').slice(0, 120),
      description: String(template.description || '').slice(0, 600),
      tone: String(template.tone || '').slice(0, 240),
      tags: String(template.tags || '').slice(0, 300),
      trendKeywords,
      trendAngles: Object.fromEntries(trendKeywords.filter((keyword) => template.trendAngles?.[keyword]).slice(0, 20).map((keyword) => [keyword, String(template.trendAngles[keyword]).slice(0, 300)])),
      styleVault: {
        voice: String(scriptStyle.voice || '').slice(0, 500),
        visualStyle: String(scriptStyle.visualStyle || '').slice(0, 600),
        preferredPhrases: String(scriptStyle.preferredPhrases || '').slice(0, 400),
        avoidList: String(scriptStyle.avoidList || '').slice(0, 400),
        colorCues: String(scriptStyle.colorCues || '').slice(0, 240),
      },
    };
    const compactInspirations = (template.inspirationReferences || []).slice(0, 12).map(({ id, label, url, included, priority, influence, elements, notes }) => ({ id, label, url, included, priority, influence, elements, notes }));
    const scriptResponse = await fetch('/api/idea-board', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: campaignContext, template: compactScriptTemplate, inspirationReferences: compactInspirations, history: [], maxOutputTokens: 900, generationMode: imageCampaign ? 'image' : 'video' }),
    });
    scriptResult = await readJson(scriptResponse);
    if (!scriptResponse.ok || !scriptResult.text) throw new Error(scriptResult.error || 'Could not prepare the scheduled campaign script.');
  }

  const createdAt = new Date().toISOString();
  let videoJob = null; let imageJob = null;
  if (imageCampaign) {
    reportProgress(onProgress, 'media');
    const imagePrompt = [
      `Campaign: ${template.title}.`, scriptResult.text,
      trendKeywords.length ? `Relevant trend references: ${trendKeywords.join(', ')}.` : '',
      `Brand visual style: ${template.styleVault?.visualStyle || 'Polished, clear, brand-safe social creative.'}`,
      template.styleVault?.brandRead ? `Detected brand character: ${template.styleVault.brandRead}` : '',
      template.styleVault?.audienceFit ? `Audience direction: ${template.styleVault.audienceFit}` : '',
      `Brand colors: ${template.styleVault?.colorCues || 'Use campaign template colors.'}`,
      Array.isArray(template.styleVault?.colorPalette) && template.styleVault.colorPalette.length ? `Brand palette: ${template.styleVault.colorPalette.map((color) => `${color.name} ${color.hex} (${color.role || 'brand color'})`).join(', ')}.` : '',
      template.styleVault?.logoAssetId ? 'An exact brand logo image is attached; preserve its shape and colors.' : '',
      template.styleVault?.referenceImageAssetId ? 'A sample brand campaign image is attached as visual direction.' : '',
      'Create a single cohesive social campaign image. Do not invent logos or add readable text.',
    ].filter(Boolean).join('\n\n');
    let blob; let imageModel = 'gemini-3.1-flash-image'; let imageCost = estimatedCostUsd;
    if (localSampleImage) {
      const logo = brandAssets.find((asset) => asset.role === 'logo');
      const logoDataUrl = logo ? `data:${logo.mimeType};base64,${logo.data}` : '';
      blob = await convertToPng(createLocalSample({ title: template.title, prompt: imagePrompt, aspectRatio, style: template.styleVault?.visualStyle, colors: template.styleVault?.colorCues, logoDataUrl }));
      imageModel = 'local-sample-renderer';
      imageCost = 0;
    } else {
      const imageResponse = await fetch('/api/generate-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: imagePrompt, aspectRatio, resolution, maxSpendUsd, brandAssets }) });
      const imageResult = await readJson(imageResponse);
      if (!imageResponse.ok || !imageResult.data) throw new Error(imageResult.error || 'Scheduled image generation failed.');
      const bytes = Uint8Array.from(atob(imageResult.data), (character) => character.charCodeAt(0));
      blob = new Blob([bytes], { type: imageResult.mimeType || 'image/png' });
      imageModel = imageResult.model;
      imageCost = imageResult.estimatedCostUsd ?? estimatedCostUsd;
    }
    if (!blob.type.startsWith('image/')) throw new Error('The image provider returned an unsupported file.');
    const imageId = `image-${template.id}-${Date.now()}`;
    await storeImageAsset(imageId, blob);
    imageJob = { id: imageId, status: 'completed', createdAt, model: imageModel, aspectRatio, resolution, estimatedCostUsd: imageCost, mimeType: blob.type, sizeBytes: blob.size, assetId: imageId, automated: true, sampleOnly: localSampleImage };
  } else {
    reportProgress(onProgress, 'media');
    const visualPrompt = [
      `Campaign: ${template.title}.`, `Script: ${scriptResult.text}`,
      trendKeywords.length ? `Relevant trend references: ${trendKeywords.join(', ')}.` : '',
      `Brand visual style: ${template.styleVault?.visualStyle || 'Polished, clear, brand-safe social creative.'}`,
      template.styleVault?.brandRead ? `Detected brand character: ${template.styleVault.brandRead}` : '',
      template.styleVault?.audienceFit ? `Audience direction: ${template.styleVault.audienceFit}` : '',
      `Brand colors: ${template.styleVault?.colorCues || 'Use campaign template colors.'}`,
      Array.isArray(template.styleVault?.colorPalette) && template.styleVault.colorPalette.length ? `Brand palette: ${template.styleVault.colorPalette.map((color) => `${color.name} ${color.hex} (${color.role || 'brand color'})`).join(', ')}.` : '',
      template.styleVault?.logoAssetId ? 'An exact brand logo image is attached; preserve its shape and colors.' : '',
      template.styleVault?.referenceImageAssetId ? 'A sample brand campaign image is attached as visual direction.' : '',
      'Create concise short-form visuals; do not render readable text into the frames.',
    ].filter(Boolean).join('\n\n');
    let blob;
    if (localVideoModel === 'local-html-mp4') {
      const palette = (template.styleVault?.colorPalette || []).map((color) => color.hex).filter((color) => /^#[0-9a-f]{6}$/i.test(color));
      blob = await renderHtmlMp4({ ...getLocalVideoSceneSettings({ ...template, trendKeywords }), title: template.title, script: scriptResult.text, prompt: visualPrompt, visualStyle: template.styleVault?.visualStyle || '', tagline: template.styleVault?.preferredPhrases || '', colors: palette, duration, aspectRatio, resolution });
    } else if (localSampleVideo) {
      blob = await renderLocalSample({ title: template.title, script: scriptResult.text, prompt: visualPrompt, style: template.styleVault?.visualStyle || '', duration, aspectRatio });
    } else {
      const videoResponse = await fetch('/api/generate-video', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: visualPrompt, duration, aspectRatio, resolution, maxSpendUsd, brandAssets }) });
      if (!videoResponse.ok) { const result = await readJson(videoResponse); throw new Error(result.error || 'Scheduled video generation failed.'); }
      blob = await videoResponse.blob();
    }
    if (!blob.type.startsWith('video/')) throw new Error('The video provider returned an unsupported file.');
    const videoId = `video-${template.id}-${Date.now()}`;
    await storeVideoAsset(videoId, blob);
    videoJob = { id: videoId, status: 'completed', createdAt, model: localVideoModel === 'local-html-mp4' ? 'Local deterministic HTML scene · MP4 · not AI generated' : localSampleVideo ? 'Local sample renderer · not AI generated' : 'gemini-omni-1.2-flash', duration, aspectRatio, resolution, channels: ['facebook-reels'], estimatedCostUsd, mimeType: blob.type, sizeBytes: blob.size, assetId: videoId, automated: true, sampleOnly: localSampleVideo };
  }
  const caption = pickCaption(scriptResult.text, template.postCaption || `A new idea from ${template.title}.`);
  return {
    trendKeywords,
    ideaBoard: { ...(template.ideaBoard || {}), generationMode: imageCampaign ? 'image' : 'video', script: scriptResult.text, model: scriptResult.model, usage: scriptResult.usage, messages: [{ role: 'user', content: campaignContext }, { role: 'assistant', content: scriptResult.text }] },
    postCaption: caption,
    ...(imageCampaign ? { imageJob, imageEvents: append(template.imageEvents, imageJob) } : { videoJob, videoEvents: append(template.videoEvents, videoJob) }),
    publishReview: { status: 'needs-review' },
    publishResult: null,
    pendingScheduledPost: { status: template.automationMode === 'hybrid' ? 'awaiting-approval' : 'ready-to-publish', scheduledFor: slotAt, createdAt, mediaType: imageCampaign ? 'image' : 'video', mediaId: imageJob?.id || videoJob?.id },
  };
}

async function publishScheduledMedia(template, job, slotAt, mediaType) {
  if (!job?.assetId) throw new Error(`The approved ${mediaType} asset is unavailable for scheduled publishing.`);
  const blob = mediaType === 'image' ? await readImageAsset(job.assetId) : await readVideoAsset(job.assetId);
  if (!blob) throw new Error(`The scheduled ${mediaType} is missing from browser storage. Generate a new ${mediaType}.`);
  const schedule = template.automationSchedule || {};
  const destinations = Array.isArray(schedule.destinations) && schedule.destinations.length ? schedule.destinations : ['facebook'];
  if (mediaType === 'image' && destinations.includes('youtube')) throw new Error('YouTube cannot publish image campaigns. Remove YouTube or switch to video.');
  const statusResults = await Promise.all(destinations.map(async (platform) => {
    const route = platform === 'youtube' ? '/api/youtube/status' : '/api/meta/status';
    const response = await fetch(route, { cache: 'no-store' });
    const result = await readJson(response);
    if (!response.ok) throw new Error(result.error || `Could not verify ${platform} connection.`);
    return { platform, result };
  }));
  const outcomes = await Promise.all(statusResults.map(async ({ platform, result: status }) => {
    const isYoutube = platform === 'youtube';
    const page = isYoutube ? null : status.pages?.find((item) => item.id === template.publishPageId);
    const accountName = isYoutube ? status.accountEmail || 'YouTube channel' : page?.name || 'Facebook Page';
    try {
      if (isYoutube && !status.connected) throw new Error('Connect YouTube before scheduled publishing.');
      if (!isYoutube && (!status.connected || !template.publishPageId || !page)) throw new Error('Connect Meta and select a Facebook Page before scheduled publishing.');
      const params = new URLSearchParams(isYoutube ? { title: template.title, description: template.postCaption || '' } : { pageId: template.publishPageId, title: template.title, caption: template.postCaption || '' });
      const endpoint = isYoutube ? '/api/youtube/publish-video' : `/api/meta/publish-${mediaType}`;
      const response = await fetch(`${endpoint}?${params}`, { method: 'POST', headers: { 'Content-Type': blob.type || job.mimeType || (mediaType === 'image' ? 'image/png' : 'video/mp4') }, body: blob });
      const published = await readJson(response);
      if (!response.ok) throw new Error(published.error || `${platform} rejected the scheduled post.`);
      return { platform, status: 'published', postId: published.id, pageId: published.pageId || '', pageName: published.pageName || '', accountName: published.accountName || published.pageName || accountName, permalinkUrl: published.permalinkUrl || '', publishedAt: published.publishedAt || new Date().toISOString() };
    } catch (error) {
      return { platform, status: 'failed', accountName, error: error.message || `${platform} scheduled publish failed.` };
    }
  }));
  const successful = outcomes.filter((item) => item.status === 'published');
  const failed = outcomes.filter((item) => item.status === 'failed');
  if (!successful.length) throw new Error(failed.map((item) => `${item.accountName}: ${item.error}`).join(' · ') || 'All scheduled destinations failed.');
  return {
    id: `scheduled-${Date.now()}`,
    status: failed.length ? 'partial' : 'published',
    destinations: outcomes,
    postId: successful[0]?.postId || '',
    pageId: successful.find((item) => item.platform === 'facebook')?.pageId || '',
    pageName: successful.find((item) => item.platform === 'facebook')?.pageName || '',
    permalinkUrl: successful[0]?.permalinkUrl || '',
    publishedAt: new Date().toISOString(),
    attemptedAt: new Date().toISOString(),
    scheduledFor: slotAt,
    mediaType,
    mediaId: job.id || job.assetId,
    title: template.title,
    caption: template.postCaption || '',
    trendKeywords: [...(template.trendKeywords || [])],
    inspirationReferences: (template.inspirationReferences || []).filter((reference) => reference.included !== false).map(({ id, label, url, priority, influence, elements }) => ({ id, label, url, priority, influence, elements })),
    error: failed.map((item) => `${item.accountName}: ${item.error}`).join(' · '),
  };
}

export async function processScheduledCampaign(template, onProgress) {
  const schedule = template.automationSchedule || {};
  if (!schedule.enabled || !schedule.nextRunAt) return null;
  const mode = template.automationMode || 'manual';
  const slotTime = new Date(schedule.nextRunAt).getTime();
  if (!Number.isFinite(slotTime)) return null;
  const now = Date.now();
  let patch = {};

  if (mode === 'hybrid') {
    const pending = template.pendingScheduledPost;
    if (pending?.scheduledFor === schedule.nextRunAt && pending.status === 'awaiting-approval') {
      if (now < slotTime || template.publishReview?.status !== 'approved' || (template.publishReview.mediaType && template.publishReview.mediaType !== (pending.mediaType || 'video'))) return null;
      try {
        const publishingEvent = automationEvent(mode, 'publishing', schedule.nextRunAt, pending.mediaType || 'video');
        reportProgress(onProgress, 'publishing');
        const event = pending.mediaType === 'image'
          ? await publishScheduledMedia(template, template.imageJob, schedule.nextRunAt, 'image')
          : await publishScheduledMedia(template, template.videoJob, schedule.nextRunAt, 'video');
        return { publishResult: event, publishEvents: append(template.publishEvents, event), automationEvents: appendAutomation(template, publishingEvent, automationEvent(mode, 'published', schedule.nextRunAt, pending.mediaType || 'video')), pendingScheduledPost: { ...pending, status: 'published' }, automationSchedule: { ...schedule, nextRunAt: nextSlot(schedule.nextRunAt, schedule.postsPerWeek, schedule.postingTimes), lastError: '' } };
      } catch (error) {
        const event = { id: `scheduled-${Date.now()}`, status: 'failed', pageId: template.publishPageId, pageName: 'Facebook Page', attemptedAt: new Date().toISOString(), scheduledFor: schedule.nextRunAt, error: error.message };
        return { publishResult: event, publishEvents: append(template.publishEvents, event), automationEvents: appendAutomation(template, automationEvent(mode, 'publishing', schedule.nextRunAt, pending.mediaType || 'video'), automationEvent(mode, 'failed', schedule.nextRunAt, pending.mediaType || 'video', error.message)), pendingScheduledPost: { ...pending, status: 'publish-failed' }, automationSchedule: { ...schedule, enabled: false, lastError: error.message } };
      }
    }
    if (pending?.scheduledFor === schedule.nextRunAt) return null;
    const prepTime = slotTime - Math.max(2, Number(schedule.prepLeadHours) || 24) * 60 * 60 * 1000;
    if (now < prepTime) return null;
    const startedEvent = automationEvent(mode, 'preparing', schedule.nextRunAt, schedule.mediaType || 'video');
    try {
      patch = await prepareCampaign(template, schedule.nextRunAt, onProgress);
      return { ...patch, automationEvents: appendAutomation(template, startedEvent, automationEvent(mode, 'awaiting-approval', schedule.nextRunAt, schedule.mediaType || 'video')), automationSchedule: { ...schedule, lastError: '' } };
    } catch (error) {
      const event = { id: `automation-${Date.now()}`, status: 'failed', createdAt: new Date().toISOString(), model: 'Scheduled campaign automation', channels: schedule.mediaType === 'image' ? ['image-post'] : ['facebook-reels'], error: error.message };
      const automationEvents = appendAutomation(template, startedEvent, automationEvent(mode, 'failed', schedule.nextRunAt, schedule.mediaType || 'video', error.message));
      return schedule.mediaType === 'image'
        ? { imageJob: event, imageEvents: append(template.imageEvents, event), automationEvents, automationSchedule: { ...schedule, nextRunAt: nextSlot(schedule.nextRunAt, schedule.postsPerWeek, schedule.postingTimes), lastError: error.message } }
        : { videoJob: event, videoEvents: append(template.videoEvents, event), automationEvents, automationSchedule: { ...schedule, nextRunAt: nextSlot(schedule.nextRunAt, schedule.postsPerWeek, schedule.postingTimes), lastError: error.message } };
    }
  }

  if (mode === 'ai') {
    const pending = template.pendingScheduledPost;
    if (pending?.scheduledFor === schedule.nextRunAt && pending.status === 'ready-to-publish') {
      if (now < slotTime) return null;
      try {
        const mediaType = pending.mediaType || 'video';
        const publishingEvent = automationEvent(mode, 'publishing', schedule.nextRunAt, mediaType);
        reportProgress(onProgress, 'publishing');
        const event = mediaType === 'image'
          ? await publishScheduledMedia(template, template.imageJob, schedule.nextRunAt, 'image')
          : await publishScheduledMedia(template, template.videoJob, schedule.nextRunAt, 'video');
        return { publishResult: event, publishEvents: append(template.publishEvents, event), automationEvents: appendAutomation(template, publishingEvent, automationEvent(mode, 'published', schedule.nextRunAt, mediaType)), pendingScheduledPost: { ...pending, status: 'published' }, automationSchedule: { ...schedule, nextRunAt: nextSlot(schedule.nextRunAt, schedule.postsPerWeek, schedule.postingTimes), lastError: '' } };
      } catch (error) {
        const mediaType = pending.mediaType || 'video';
        const event = { id: `automation-${Date.now()}`, status: 'failed', createdAt: new Date().toISOString(), model: 'Scheduled campaign publishing', channels: mediaType === 'image' ? ['facebook-page'] : ['facebook-reels'], error: error.message };
        return { ...(mediaType === 'image' ? { imageJob: event, imageEvents: append(template.imageEvents, event) } : { videoJob: event, videoEvents: append(template.videoEvents, event) }), automationEvents: appendAutomation(template, automationEvent(mode, 'publishing', schedule.nextRunAt, mediaType), automationEvent(mode, 'failed', schedule.nextRunAt, mediaType, error.message)), pendingScheduledPost: { ...pending, status: 'publish-failed' }, automationSchedule: { ...schedule, enabled: false, lastError: error.message } };
      }
    }
    if (pending?.scheduledFor === schedule.nextRunAt) return null;
    const prepTime = slotTime - Math.max(2, Number(schedule.prepLeadHours) || 24) * 60 * 60 * 1000;
    if (now < prepTime) return null;
    const startedEvent = automationEvent(mode, 'preparing', schedule.nextRunAt, schedule.mediaType || 'video');
    try {
      patch = await prepareCampaign(template, schedule.nextRunAt, onProgress);
      return { ...patch, automationEvents: appendAutomation(template, startedEvent), automationSchedule: { ...schedule, lastError: '' } };
    } catch (error) {
      const imageCampaign = schedule.mediaType === 'image';
      const event = { id: `automation-${Date.now()}`, status: 'failed', createdAt: new Date().toISOString(), model: 'Scheduled campaign automation', channels: imageCampaign ? ['facebook-page'] : ['facebook-reels'], error: error.message };
      const automationEvents = appendAutomation(template, startedEvent, automationEvent(mode, 'failed', schedule.nextRunAt, imageCampaign ? 'image' : 'video', error.message));
      return imageCampaign
        ? { imageJob: event, imageEvents: append(template.imageEvents, event), automationEvents, automationSchedule: { ...schedule, nextRunAt: nextSlot(schedule.nextRunAt, schedule.postsPerWeek, schedule.postingTimes), lastError: error.message } }
        : { videoJob: event, videoEvents: append(template.videoEvents, event), automationEvents, automationSchedule: { ...schedule, nextRunAt: nextSlot(schedule.nextRunAt, schedule.postsPerWeek, schedule.postingTimes), lastError: error.message } };
    }
  }

  if (now < slotTime) return null;

  const latestImage = template.imageJob?.status === 'completed' && (!template.videoJob || new Date(template.imageJob.createdAt || 0).getTime() >= new Date(template.videoJob.createdAt || 0).getTime());
  const job = latestImage ? template.imageJob : template.videoJob;
  const mediaType = latestImage ? 'image' : 'video';
  const hasAlreadyPublished = template.publishEvents?.some((event) => event.status === 'published' && (event.mediaId === job?.id || event.mediaId === job?.assetId || (mediaType === 'video' && (event.videoId === job?.id || event.videoId === job?.assetId))));
  if (template.publishReview?.status !== 'approved' || (template.publishReview.mediaType && template.publishReview.mediaType !== mediaType) || !job?.assetId || !template.postCaption?.trim() || hasAlreadyPublished) {
    const message = `Manual mode skipped a scheduled slot because there was no new approved ${mediaType} and caption ready.`;
    const event = { id: `scheduled-${Date.now()}`, status: 'failed', pageId: template.publishPageId, pageName: 'Facebook Page', attemptedAt: new Date().toISOString(), scheduledFor: schedule.nextRunAt, error: message };
    return { publishEvents: append(template.publishEvents, event), automationEvents: appendAutomation(template, automationEvent(mode, 'skipped', schedule.nextRunAt, mediaType, message)), automationSchedule: { ...schedule, nextRunAt: nextSlot(schedule.nextRunAt, schedule.postsPerWeek, schedule.postingTimes), lastError: message } };
  }
  try {
    const publishingEvent = automationEvent(mode, 'publishing', schedule.nextRunAt, mediaType);
    reportProgress(onProgress, 'publishing');
    const event = await publishScheduledMedia(template, job, schedule.nextRunAt, mediaType);
    return { publishResult: event, publishEvents: append(template.publishEvents, event), automationEvents: appendAutomation(template, publishingEvent, automationEvent(mode, 'published', schedule.nextRunAt, mediaType)), automationSchedule: { ...schedule, nextRunAt: nextSlot(schedule.nextRunAt, schedule.postsPerWeek, schedule.postingTimes), lastError: '' } };
  } catch (error) {
    const event = { id: `scheduled-${Date.now()}`, status: 'failed', pageId: template.publishPageId, pageName: 'Facebook Page', attemptedAt: new Date().toISOString(), scheduledFor: schedule.nextRunAt, error: error.message };
    return { publishResult: event, publishEvents: append(template.publishEvents, event), automationEvents: appendAutomation(template, automationEvent(mode, 'publishing', schedule.nextRunAt, mediaType), automationEvent(mode, 'failed', schedule.nextRunAt, mediaType, error.message)), automationSchedule: { ...schedule, enabled: false, lastError: error.message } };
  }
}

export async function processScheduledReplies(template) {
  const queue = Array.isArray(template.engagementQueue) ? template.engagementQueue : [];
  const due = queue.filter((item) => item.status === 'scheduled' && new Date(item.scheduledAt).getTime() <= Date.now());
  if (!due.length) return null;
  let nextQueue = queue;
  const events = [];
  for (const item of due) {
    try {
      const isYoutube = item.platform === 'youtube';
      const endpoint = isYoutube ? '/api/youtube/reply' : `/api/meta/reply?pageId=${encodeURIComponent(item.pageId)}`;
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commentId: item.commentId, message: item.message }),
      });
      const result = await readJson(response);
      if (!response.ok) throw new Error(result.error || `${isYoutube ? 'YouTube' : 'Meta'} rejected the scheduled reply.`);
      const event = { id: `reply-${Date.now()}-${item.id}`, status: 'published', platform: isYoutube ? 'youtube' : 'facebook', replyId: result.id, pageId: result.pageId, pageName: result.pageName || result.accountName || item.pageName, commentId: item.commentId, message: item.message, scheduledAt: item.scheduledAt, publishedAt: result.publishedAt || new Date().toISOString() };
      events.push(event);
      nextQueue = nextQueue.map((entry) => entry.id === item.id ? { ...entry, status: 'published', resultId: result.id, completedAt: event.publishedAt } : entry);
    } catch (error) {
      const failedAt = new Date().toISOString();
      events.push({ id: `reply-${Date.now()}-${item.id}`, status: 'failed', platform: item.platform || 'facebook', pageId: item.pageId, pageName: item.pageName, commentId: item.commentId, message: item.message, scheduledAt: item.scheduledAt, attemptedAt: failedAt, error: error.message });
      nextQueue = nextQueue.map((entry) => entry.id === item.id ? { ...entry, status: 'failed', error: error.message, completedAt: failedAt } : entry);
    }
  }
  return { engagementQueue: nextQueue.slice(-100), replyEvents: [...(template.replyEvents || []), ...events].slice(-100) };
}
