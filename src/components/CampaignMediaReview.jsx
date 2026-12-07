import React, { useEffect, useState } from 'react';
import { Check, Download, Film, LoaderCircle } from 'lucide-react';
import { readVideoAsset } from '../lib/mediaAssets';

const CHANNEL_NAMES = {
  'instagram-reels': 'Instagram Reels',
  'facebook-reels': 'Facebook Reels',
  tiktok: 'TikTok',
  'youtube-shorts': 'YouTube Shorts',
};

export default function CampaignMediaReview({ template, onUpdate, onBackToVideo }) {
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [storageError, setStorageError] = useState('');
  const videoJob = template.videoJob;

  useEffect(() => {
    let cancelled = false;
    const assetId = videoJob?.assetId;
    if (!assetId) return undefined;
    setLoading(true);
    readVideoAsset(assetId).then((blob) => {
      if (!cancelled && blob) setVideoUrl(URL.createObjectURL(blob));
      if (!cancelled && !blob) setStorageError('The saved video is missing from this browser. Reopen Create Video and generate or download a new copy.');
    }).catch(() => {
      if (!cancelled) setStorageError('Could not load the saved video from browser storage.');
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [videoJob?.assetId]);

  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);

  const approve = () => onUpdate({ publishReview: { status: 'approved', approvedAt: new Date().toISOString(), channels: videoJob?.channels || [] } });
  const caption = template.postCaption || '';
  const channelNames = (videoJob?.channels || []).map((channel) => CHANNEL_NAMES[channel] || channel);

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">{template.code} · {template.title}</p><h1 className="mt-1 text-2xl font-bold">Review Campaign Media</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Check the generated clip, prepare its caption, and approve it before the publishing step.</p></div><button onClick={onBackToVideo} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">← Back to Create Video</button></header>

      {videoJob?.status === 'completed' ? <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">Generated video</h2><p className="mt-1 text-xs text-white/45">{videoJob.duration}s · {videoJob.aspectRatio} · {videoJob.resolution} · {videoJob.model}</p></div><span className="rounded-full border border-emerald-400/20 bg-emerald-400/5 px-2.5 py-1 text-[10px] text-emerald-300">Ready to review</span></div>
          <div className="flex min-h-72 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#1F1F1F]">{loading ? <LoaderCircle className="h-6 w-6 animate-spin text-[#10B981]" /> : videoUrl ? <video src={videoUrl} controls className="max-h-[620px] w-full object-contain" /> : <div className="p-8 text-center"><Film className="mx-auto h-7 w-7 text-white/25" /><p className="mt-3 text-xs text-white/45">{storageError || 'No saved video asset is available.'}</p></div>}</div>
          {videoUrl && <a href={videoUrl} download={`${template.title.trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-clip.mp4`} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/5"><Download className="h-3.5 w-3.5" />Download MP4</a>}
        </section>

        <aside className="space-y-5"><section className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><h2 className="text-sm font-semibold">Post details</h2><p className="mt-1 text-xs text-white/45">Edit the caption and confirm the intended channels before approval.</p></div>
          <label className="block text-xs text-white/65">Caption<textarea rows={8} maxLength={2200} value={caption} onChange={(event) => onUpdate({ postCaption: event.target.value, publishReview: { status: 'needs-review' } })} placeholder="Write a post caption for this campaign…" className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm leading-relaxed text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label><p className="text-right text-[10px] text-white/35">{caption.length}/2200 characters</p>
          <div><h3 className="text-xs font-semibold text-white/75">Selected destinations</h3><div className="mt-2 flex flex-wrap gap-2">{channelNames.length ? channelNames.map((name) => <span key={name} className="rounded-full border border-white/10 bg-[#1F1F1F] px-2.5 py-1 text-[10px] text-white/60">{name}</span>) : <span className="text-xs text-white/40">No destinations selected</span>}</div></div>
          {template.publishReview?.status === 'approved' ? <div className="flex items-center gap-2 rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3 text-xs text-emerald-200"><Check className="h-4 w-4" />Approved for the next publishing step</div> : <button onClick={approve} disabled={!caption.trim() || !videoUrl || !channelNames.length} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-3 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"><Check className="h-4 w-4" />Approve for publishing</button>}
          <p className="text-[10px] leading-relaxed text-white/35">Approval records your review only. This prototype does not publish to social accounts yet.</p>
        </section></aside>
      </div> : <div className="rounded-2xl border border-dashed border-white/15 bg-[#262626] p-10 text-center"><Film className="mx-auto h-8 w-8 text-white/25" /><h2 className="mt-4 text-sm font-semibold">No generated video to review</h2><p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-white/45">Create a clip first. Once it is saved, it will appear here with its selected destinations.</p><button onClick={onBackToVideo} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] hover:bg-emerald-400"><Film className="h-3.5 w-3.5" />Open Create Video</button></div>}
    </section>
  );
}
