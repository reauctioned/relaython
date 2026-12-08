import React, { useEffect, useState } from 'react';
import { Check, Download, Film, Image as ImageIcon, LoaderCircle } from 'lucide-react';
import { readImageAsset, readVideoAsset } from '../lib/mediaAssets';

const CHANNEL_NAMES = {
  'instagram-reels': 'Instagram Reels',
  'facebook-reels': 'Facebook Reels',
  tiktok: 'TikTok',
  'youtube-shorts': 'YouTube Shorts',
};

export default function CampaignMediaReview({ template, onUpdate, onBackToVideo, onBackToImage, onConnectSocials }) {
  const [mediaUrl, setMediaUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [metaPages, setMetaPages] = useState([]);
  const [pageId, setPageId] = useState(template.publishPageId || '');
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const videoJob = template.videoJob;
  const imageJob = template.imageJob;
  const isImage = imageJob?.status === 'completed' && (!videoJob || new Date(imageJob.createdAt || 0).getTime() >= new Date(videoJob.createdAt || 0).getTime());
  const activeJob = isImage ? imageJob : videoJob;
  const scheduledAutomation = Boolean(template.automationSchedule?.enabled);
  const automationMode = template.automationMode || 'manual';
  const hybridAwaitingApproval = automationMode === 'hybrid' && template.pendingScheduledPost?.status === 'awaiting-approval';
  const scheduledManualImage = isImage && scheduledAutomation && template.automationMode === 'manual';
  const scheduledHybridImage = isImage && scheduledAutomation && template.automationMode === 'hybrid' && template.automationSchedule?.mediaType === 'image';
  const isApprovedForActiveMedia = template.publishReview?.status === 'approved' && (template.publishReview.mediaType ? template.publishReview.mediaType === (isImage ? 'image' : 'video') : !isImage);
  const publishedForActiveMedia = template.publishResult?.status === 'published' && (template.publishResult.mediaType ? template.publishResult.mediaType === (isImage ? 'image' : 'video') : !isImage);
  const scheduledAt = template.automationSchedule?.nextRunAt ? new Date(template.automationSchedule.nextRunAt).toLocaleString() : '';

  useEffect(() => {
    let cancelled = false;
    const assetId = activeJob?.assetId;
    if (!assetId) return undefined;
    setLoading(true);
    (isImage ? readImageAsset(assetId) : readVideoAsset(assetId)).then((blob) => {
      if (!cancelled && blob) setMediaUrl(URL.createObjectURL(blob));
      if (!cancelled && !blob) setStorageError(`The saved ${isImage ? 'image' : 'video'} is missing from this browser. Reopen Create ${isImage ? 'Image' : 'Video'} and generate or download a new copy.`);
    }).catch(() => {
      if (!cancelled) setStorageError('Could not load the saved video from browser storage.');
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [activeJob?.assetId, isImage]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/meta/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => {
      if (cancelled || !result) return;
      setMetaPages(result.pages || []);
      setPageId((current) => result.pages?.some((page) => page.id === current) ? current : (result.pages?.[0]?.id || ''));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => () => { if (mediaUrl) URL.revokeObjectURL(mediaUrl); }, [mediaUrl]);

  const approve = () => {
    if (automationMode === 'ai' && scheduledAutomation) return;
    const approval = { id: `approval-${Date.now()}`, status: 'approved', approvedAt: new Date().toISOString(), channels: isImage ? ['facebook-page'] : videoJob?.channels || [], model: activeJob?.model, duration: activeJob?.duration, resolution: activeJob?.resolution, estimatedCostUsd: activeJob?.estimatedCostUsd, mediaType: isImage ? 'image' : 'video' };
    onUpdate({ publishReview: approval, approvalEvents: [...(template.approvalEvents || []), approval].slice(-100) });
  };
  const publishToFacebook = async () => {
    if (automationMode === 'ai' && scheduledAutomation) return;
    setConfirmPublish(false);
    setPublishing(true);
    setPublishError('');
    const startedAt = new Date().toISOString();
    const selectedPage = metaPages.find((page) => page.id === pageId);
    try {
      const media = await fetch(mediaUrl).then((response) => response.blob());
      const params = new URLSearchParams({ pageId, caption, title: template.title });
      const response = await fetch(`/api/meta/${isImage ? 'publish-image' : 'publish-video'}?${params}`, { method: 'POST', headers: { 'Content-Type': media.type || (isImage ? 'image/png' : 'video/mp4') }, body: media });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Facebook publishing failed.');
      const event = { id: `publish-${Date.now()}`, status: 'published', postId: result.id, pageId: result.pageId, pageName: result.pageName, permalinkUrl: result.permalinkUrl || '', publishedAt: result.publishedAt || new Date().toISOString(), attemptedAt: startedAt, mediaType: isImage ? 'image' : 'video', mediaId: activeJob?.id || activeJob?.assetId };
      onUpdate({ publishResult: event, publishEvents: [...(template.publishEvents || []), event].slice(-100) });
    } catch (error) {
      const message = error.message || 'Facebook publishing failed.';
      setPublishError(message);
      const event = { id: `publish-${Date.now()}`, status: 'failed', pageId, pageName: selectedPage?.name || 'Facebook Page', attemptedAt: startedAt, error: message };
      onUpdate({ publishResult: event, publishEvents: [...(template.publishEvents || []), event].slice(-100) });
    } finally {
      setPublishing(false);
    }
  };
  const caption = template.postCaption || '';
  const channelNames = isImage ? ['Facebook Page'] : (videoJob?.channels || []).map((channel) => CHANNEL_NAMES[channel] || channel);

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">{template.code} · {template.title}</p><h1 className="mt-1 text-2xl font-bold">Review Campaign Media</h1><p className="mt-2 max-w-2xl text-sm text-white/60">{automationMode === 'ai' && scheduledAutomation ? 'Review this saved media; the scheduled AI workflow manages the next approval-free publish.' : 'Check the generated media, prepare its caption, and approve it before publishing.'}</p></div><button onClick={isImage ? onBackToImage : onBackToVideo} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">← Back to Create {isImage ? 'Image' : 'Video'}</button></header>

      <section className={`rounded-xl border p-4 ${automationMode === 'hybrid' && scheduledAutomation ? 'border-amber-300/20 bg-amber-300/5' : automationMode === 'ai' && scheduledAutomation ? 'border-[#10B981]/20 bg-[#10B981]/5' : 'border-white/10 bg-[#262626]'}`} aria-live="polite">
        <p className="text-xs font-semibold text-white/80">{automationMode === 'ai' && scheduledAutomation ? 'AI mode · approval is skipped' : automationMode === 'hybrid' && scheduledAutomation ? (hybridAwaitingApproval ? 'Hybrid mode · approval required' : 'Hybrid mode · approval before scheduled publishing') : automationMode === 'manual' && scheduledAutomation ? 'Manual mode · approval required' : 'Review and approve before publishing'}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-white/55">{automationMode === 'ai' && scheduledAutomation ? `The next scheduled run will generate and publish a ${template.automationSchedule?.mediaType === 'image' ? 'new image' : 'new video'} automatically. This review screen cannot approve or publish it manually.` : automationMode === 'hybrid' && scheduledAutomation ? (hybridAwaitingApproval ? `AI has prepared a ${template.pendingScheduledPost.mediaType || (isImage ? 'image' : 'video')}. Approve it here; it will publish at or after ${scheduledAt}.` : `AI prepares the campaign before its slot, then waits for your approval before publishing${scheduledAt ? ` at or after ${scheduledAt}` : ''}.`) : automationMode === 'manual' && scheduledAutomation ? `Approve the prepared ${isImage ? 'image' : 'video'} and the scheduler will publish it at the configured time. A missed approval skips that slot.` : 'Approve the content first, then confirm the separate publish action when you are ready.'}</p>
      </section>

      {activeJob?.status === 'completed' ? <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">Generated {isImage ? 'image' : 'video'}</h2><p className="mt-1 text-xs text-white/45">{activeJob.aspectRatio} · {activeJob.resolution} · {activeJob.model}</p></div><span className="rounded-full border border-emerald-400/20 bg-emerald-400/5 px-2.5 py-1 text-[10px] text-emerald-300">Ready to review</span></div>
          <div className="flex min-h-72 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#1F1F1F]">{loading ? <LoaderCircle className="h-6 w-6 animate-spin text-[#10B981]" /> : mediaUrl ? (isImage ? <img src={mediaUrl} alt={`Campaign artwork for ${template.title}`} className="max-h-[620px] max-w-full object-contain" /> : <video src={mediaUrl} controls className="max-h-[620px] w-full object-contain" />) : <div className="p-8 text-center">{isImage ? <ImageIcon className="mx-auto h-7 w-7 text-white/25" /> : <Film className="mx-auto h-7 w-7 text-white/25" />}<p className="mt-3 text-xs text-white/45">{storageError || `No saved ${isImage ? 'image' : 'video'} asset is available.`}</p></div>}</div>
          {mediaUrl && <a href={mediaUrl} download={`${template.title.trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-campaign.${isImage ? (activeJob.mimeType === 'image/jpeg' ? 'jpg' : 'png') : 'mp4'}`} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/5"><Download className="h-3.5 w-3.5" />Download {isImage ? 'image' : 'MP4'}</a>}
        </section>

        <aside className="space-y-5"><section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><h2 className="text-sm font-semibold">Post details</h2><p className="mt-1 text-xs text-white/45">Edit the caption and confirm the intended channels before approval.</p></div>
          <label className="block text-xs text-white/65">Caption<textarea rows={8} maxLength={2200} value={caption} onChange={(event) => onUpdate({ postCaption: event.target.value, publishReview: { status: 'needs-review' } })} placeholder="Write a post caption for this campaign…" className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm leading-relaxed text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label><p className="text-right text-[10px] text-white/35">{caption.length}/2200 characters</p>
          <div><h3 className="text-xs font-semibold text-white/75">Selected destinations</h3><div className="mt-2 flex flex-wrap gap-2">{channelNames.length ? channelNames.map((name) => <span key={name} className="rounded-full border border-white/10 bg-[#1F1F1F] px-2.5 py-1 text-[10px] text-white/60">{name}</span>) : <span className="text-xs text-white/40">No destinations selected</span>}</div></div>
          {metaPages.length > 0 && <label className="block text-xs text-white/65">Facebook Page<select value={pageId} onChange={(event) => { setPageId(event.target.value); onUpdate({ publishPageId: event.target.value }); }} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white focus:border-[#10B981] focus:outline-none">{metaPages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</select></label>}
          {!metaPages.length && <button type="button" onClick={onConnectSocials} className="w-full rounded-lg border border-white/10 px-3 py-2.5 text-xs font-semibold text-white/70 hover:bg-white/5">Connect a Facebook Page in Social Accounts</button>}
          {publishedForActiveMedia ? <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3 text-xs text-emerald-200"><div className="flex items-center gap-2"><Check className="h-4 w-4" />Published to {template.publishResult.pageName}</div><p className="mt-1 text-[10px] text-emerald-100/60">Post ID: {template.publishResult.postId}</p></div> : <>
            {automationMode === 'ai' && scheduledAutomation ? <div className="rounded-lg border border-[#10B981]/20 bg-[#10B981]/5 p-3 text-xs text-emerald-100">No approval action is needed. AI will publish the next campaign automatically.</div> : isApprovedForActiveMedia ? <div className="flex items-center gap-2 rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3 text-xs text-emerald-200"><Check className="h-4 w-4" />Approved for publishing</div> : <button onClick={approve} disabled={!caption.trim() || !mediaUrl || !channelNames.length} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-3 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"><Check className="h-4 w-4" />{scheduledManualImage || scheduledHybridImage ? 'Approve scheduled image' : scheduledAutomation && automationMode === 'hybrid' && !isImage ? 'Approve scheduled post' : 'Approve for publishing'}</button>}
            {(isImage || template.automationMode !== 'ai') && isApprovedForActiveMedia && (scheduledAutomation && (!isImage || scheduledManualImage || scheduledHybridImage) ? <div className="rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-xs text-white/60">This approved {isImage ? 'image' : 'post'} is scheduled for {scheduledAt}. The scheduler will publish it to the selected Page.</div> : <button onClick={() => { setPublishError(''); setConfirmPublish(true); }} disabled={!metaPages.length || !pageId || publishing || !mediaUrl} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-xs font-bold text-emerald-100 hover:bg-[#10B981]/15 disabled:cursor-not-allowed disabled:opacity-40">{publishing ? <><LoaderCircle className="h-4 w-4 animate-spin" />Publishing…</> : `Publish ${isImage ? 'image' : 'video'} to Facebook Page`}</button>)}
          </>}
          {publishError && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-200">{publishError}</p>}
          <p className="text-[10px] leading-relaxed text-white/35">Publishing sends this {isImage ? 'image' : 'video'} and caption to Meta and makes it public on the selected Facebook Page. Review the final confirmation before continuing.</p>
        </section></aside>
      </div> : <div className="rounded-2xl border border-dashed border-white/15 bg-[#262626] p-10 text-center"><Film className="mx-auto h-8 w-8 text-white/25" /><h2 className="mt-4 text-sm font-semibold">No generated campaign media to review</h2><p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-white/45">Create an image or clip first. Once it is saved, it will appear here with its caption and publishing setup.</p><div className="mt-5 flex justify-center gap-2"><button onClick={onBackToImage} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-xs font-bold text-white/75 hover:bg-white/5"><ImageIcon className="h-3.5 w-3.5" />Create Image</button><button onClick={onBackToVideo} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400"><Film className="h-3.5 w-3.5" />Create Video</button></div></div>}
      {confirmPublish && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="confirm-publish-title"><section className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-6 shadow-2xl"><div><h2 id="confirm-publish-title" className="text-lg font-bold">Publish this {isImage ? 'image' : 'video'}?</h2><p className="mt-2 text-sm leading-relaxed text-white/60">This will upload the generated {isImage ? 'image' : 'video'} and caption to <strong className="text-white">{metaPages.find((page) => page.id === pageId)?.name || 'the selected Facebook Page'}</strong>. The post will be public and cannot be recalled by this app.</p></div><div className="max-h-32 overflow-auto rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-xs text-white/55">{caption}</div><div className="flex justify-end gap-2 border-t border-white/10 pt-4"><button onClick={() => setConfirmPublish(false)} className="rounded-lg px-4 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Cancel</button><button onClick={publishToFacebook} className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#101719] hover:bg-emerald-400">Confirm and publish</button></div></section></div>}
    </section>
  );
}
