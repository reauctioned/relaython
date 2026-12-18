import React, { useEffect, useState } from 'react';
import { Bot, Check, ChevronDown, Clock3, Facebook, Hand, UsersRound, Youtube } from 'lucide-react';

class OperationalModesBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) { return { error }; }

  componentDidUpdate(previousProps) {
    if (this.state.error && (previousProps.templateId !== this.props.templateId || previousProps.mode !== this.props.mode)) this.setState({ error: null });
  }

  render() {
    if (this.state.error) return <main className="mx-auto w-full max-w-5xl space-y-3 rounded-2xl border border-rose-300/20 bg-[#262626] p-6"><h1 className="text-lg font-bold text-rose-100">Operational Mode could not load</h1><p className="text-sm text-white/60">The workspace is still available. This template may contain invalid saved mode or schedule data.</p><pre className="overflow-auto rounded-lg bg-black/20 p-3 text-xs text-rose-100/80">{this.state.error.message}</pre><button type="button" onClick={() => this.setState({ error: null })} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70 hover:bg-white/5">Try again</button></main>;
    return this.props.children;
  }
}

const MODES = [
  {
    id: 'manual',
    name: 'Manual',
    icon: Hand,
    summary: 'You run every step.',
    details: 'You choose trends, write and revise the idea, start generation, review the result, and approve the scheduled post.',
    path: ['You select keywords and write the brief', 'You start generation and review the result', 'You approve; the scheduler posts at the chosen time'],
  },
  {
    id: 'hybrid',
    name: 'Hybrid',
    icon: UsersRound,
    summary: 'AI prepares the campaign; you approve the post.',
    details: 'At the preparation time, AI checks trends and prepares the selected image or video. It waits for your approval before the scheduled post goes public.',
    path: ['AI collects relevant trend references', 'AI drafts the campaign and generates your selected media', 'You approve; it posts at the scheduled time'],
  },
  {
    id: 'ai',
    name: 'AI',
    icon: Bot,
    summary: 'AI creates and publishes on schedule.',
    details: 'Ahead of each scheduled slot, AI chooses relevant trends and prepares the media. It holds the finished post, then publishes to the selected connected accounts at the scheduled time without a review step.',
    path: ['AI checks trends and prepares ahead of the slot', 'AI holds the finished media for its scheduled time', 'AI publishes to the selected social accounts'],
  },
];

function OperationalModesContent({ template, onUpdate, onOpenReview, onConnectSocials, automationRun }) {
  const [pages, setPages] = useState([]);
  const [youtubeStatus, setYoutubeStatus] = useState({ connected: false, accountEmail: '' });
  const [providerStatus, setProviderStatus] = useState([]);
  const [destinationsOpen, setDestinationsOpen] = useState(false);
  const [confirmClearPending, setConfirmClearPending] = useState(false);
  useEffect(() => { fetch('/api/meta/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => setPages(result?.pages || [])).catch(() => {}); }, []);
  useEffect(() => { fetch('/api/youtube/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => result && setYoutubeStatus(result)).catch(() => {}); }, []);
  useEffect(() => { fetch('/api/providers', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => result?.providers && setProviderStatus(result.providers)).catch(() => {}); }, []);
  const activeMode = MODES.find((mode) => mode.id === template.automationMode) || MODES[0];
  const schedule = template.automationSchedule || {};
  const selectedDestinations = Array.isArray(schedule.destinations) ? schedule.destinations : ['facebook'];
  const cadence = Number(schedule.postsPerWeek) || 1;
  const videoSettings = template.videoSettings || {};
  const imageSettings = template.imageSettings || {};
  const postingTimes = Array.isArray(schedule.postingTimes) && schedule.postingTimes.length ? [...new Set(schedule.postingTimes)].slice(0, 2).sort() : [schedule.localTime || '10:00'];
  const automatedImage = ['hybrid', 'ai'].includes(activeMode.id) && schedule.mediaType === 'image';
  const hybridImage = activeMode.id === 'hybrid' && automatedImage;
  const localHybridSample = hybridImage && imageSettings.model === 'local-sample-renderer';
  const localVideoSample = !automatedImage && ['local-sample-renderer', 'local-html-mp4'].includes(videoSettings.model);
  const googleConnected = Boolean(providerStatus.find((provider) => provider.id === 'google')?.connected);
  const rate = { '360p': 0.023, '720p': 0.07, '1080p': 0.104 }[videoSettings.resolution] || 0.07;
  const imageRate = { '512px': 0.045, '1K': 0.067, '2K': 0.101 }[imageSettings.resolution] || 0.067;
  const projectedWeeklyCost = localHybridSample || localVideoSample ? 0 : automatedImage ? imageRate * cadence : (Number(videoSettings.duration) || 8) * rate * cadence;
  const localDateValue = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const getNextScheduledTime = (times, startDate = schedule.startDate || localDateValue()) => {
    const candidates = times.map((time) => {
      const [hours, minutes] = time.split(':').map(Number);
      const [year, month, day] = startDate.split('-').map(Number);
      const candidate = new Date(year, month - 1, day);
      candidate.setHours(hours || 0, minutes || 0, 0, 0);
      while (candidate.getTime() <= Date.now()) candidate.setDate(candidate.getDate() + 1);
      return candidate;
    });
    return candidates.sort((a, b) => a - b)[0].toISOString();
  };
  const updateSchedule = (changes) => {
    const next = { ...schedule, ...changes };
    if ('localTime' in changes) {
      const times = [...new Set([changes.localTime || '10:00', ...postingTimes.slice(1)])].sort();
      next.postingTimes = times;
      next.localTime = times[0];
    }
    if ('postingTimes' in changes) {
      next.postingTimes = [...new Set(changes.postingTimes)].slice(0, 2).sort();
      next.localTime = next.postingTimes[0] || '10:00';
    }
    const activating = changes.enabled === true;
    const editingPausedSchedule = !schedule.enabled && ('postsPerWeek' in changes || 'localTime' in changes || 'postingTimes' in changes || 'startDate' in changes);
    if (activating || editingPausedSchedule) {
      next.nextRunAt = getNextScheduledTime(next.postingTimes || [next.localTime || '10:00'], next.startDate || localDateValue());
      next.lastError = '';
    }
    onUpdate({ automationSchedule: next, ...(template.pendingScheduledPost?.status === 'awaiting-approval' && next.enabled ? { pendingScheduledPost: { ...template.pendingScheduledPost, scheduledFor: next.nextRunAt } } : {}) });
  };
  const toggleDestination = (id) => {
    const nextDestinations = selectedDestinations.includes(id) ? selectedDestinations.filter((item) => item !== id) : [...selectedDestinations, id];
    updateSchedule({ destinations: nextDestinations });
  };
  const destinationsReady = selectedDestinations.length > 0
    && selectedDestinations.every((id) => id === 'facebook' ? pages.some((page) => page.id === template.publishPageId) : id === 'youtube' ? youtubeStatus.connected && schedule.mediaType !== 'image' : false);
  const selectedDestinationNames = selectedDestinations.map((id) => id === 'facebook' ? 'Facebook' : id === 'youtube' ? 'YouTube' : id).join(' + ');
  const toggleSchedule = () => {
    if (!schedule.enabled && !destinationsReady) return;
    updateSchedule({ enabled: !schedule.enabled });
  };
  const nextTime = schedule.nextRunAt ? new Date(schedule.nextRunAt) : null;
  const safeNextTime = nextTime && !Number.isNaN(nextTime.getTime()) ? nextTime.toLocaleString() : 'Enable scheduling to see the next run';
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time';
  const isTimelineMode = activeMode.id === 'hybrid' || activeMode.id === 'ai';
  const pendingPost = template.pendingScheduledPost;
  const matchingHybridPending = activeMode.id === 'hybrid' && Boolean(pendingPost) && pendingPost.scheduledFor === schedule.nextRunAt && pendingPost.status === 'awaiting-approval';
  const matchingAiPending = activeMode.id === 'ai' && Boolean(pendingPost) && pendingPost.scheduledFor === schedule.nextRunAt && pendingPost.status === 'ready-to-publish';
  const slotTimestamp = nextTime?.getTime() || 0;
  const preparationTimestamp = slotTimestamp - Math.max(2, Number(schedule.prepLeadHours) || 24) * 60 * 60 * 1000;
  const timelineSteps = activeMode.id === 'hybrid'
    ? ['Trend scan', hybridImage ? 'Generate image' : 'Generate video', 'Review and approve', `Publish to ${selectedDestinationNames}`]
    : ['Prepare content', 'Wait for scheduled time', `Publish to ${selectedDestinationNames}`];
  const timelineActiveIndex = automationRun
    ? (automationRun.phase === 'trends' ? 0 : automationRun.phase === 'creative' ? (activeMode.id === 'ai' ? 0 : 1) : automationRun.phase === 'media' ? (activeMode.id === 'ai' ? 0 : 1) : timelineSteps.length - 1)
    : matchingHybridPending ? (template.publishReview?.status === 'approved' ? 3 : 2)
      : matchingAiPending && Date.now() < slotTimestamp ? 1
        : activeMode.id === 'hybrid' ? 0 : (slotTimestamp > 0 && Date.now() >= slotTimestamp ? 1 : 0);
  const timelineStatus = !schedule.enabled ? 'Schedule is off'
    : schedule.lastError ? 'Needs attention · check Last run below'
      : automationRun ? ({ trends: 'Checking current trends…', creative: 'Writing the campaign draft…', media: `Generating ${hybridImage ? 'image' : 'video'}…`, publishing: `Publishing to ${selectedDestinationNames}…` }[automationRun.phase] || 'Campaign is running…')
        : matchingHybridPending ? (template.publishReview?.status === 'approved' ? `Approved · waiting to publish at ${new Date(pendingPost.scheduledFor).toLocaleString()}` : 'Media is ready · waiting for your approval')
          : matchingAiPending ? `Media is ready · waiting to publish at ${new Date(pendingPost.scheduledFor).toLocaleString()}`
            : isTimelineMode && slotTimestamp > 0 && Date.now() >= preparationTimestamp ? 'Preparation window is open · checking for work every 30 seconds'
            : isTimelineMode && slotTimestamp > 0 ? `Preparation begins ${new Date(preparationTimestamp).toLocaleString()}`
              : isTimelineMode ? 'Set a scheduled post time to start the timeline'
              : slotTimestamp > Date.now() ? `Waiting for ${safeNextTime}` : 'Waiting for the scheduled run…';
  const completedThrough = automationRun
    ? timelineActiveIndex - 1
          : matchingHybridPending ? (template.publishReview?.status === 'approved' ? 2 : 1)
      : matchingAiPending ? 0
      : activeMode.id === 'ai' && !automationRun ? -1 : -1;
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6">
      <header><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">{template.code} · {template.title}</p><h1 className="mt-1 text-2xl font-bold">Operational Mode</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Choose how much of this campaign workflow is guided by you or by AI. The selection is saved with this template.</p></header>

      <section className="grid gap-3 md:grid-cols-3" aria-label="Automation mode">
        {MODES.map((mode) => {
          const Icon = mode.icon;
          const selected = activeMode.id === mode.id;
          return <button key={mode.id} type="button" aria-pressed={selected} disabled={Boolean(schedule.enabled && !selected)} title={schedule.enabled && !selected ? 'Pause the schedule before changing modes' : undefined} onClick={() => onUpdate({ automationMode: mode.id })} className={`rounded-2xl border p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-55 ${selected ? 'border-[#10B981]/60 bg-[#10B981]/[0.07] shadow-[0_0_24px_rgba(16,185,129,0.06)]' : 'border-white/10 bg-[#262626] hover:border-white/25'}`}>
            <div className="flex items-start justify-between gap-3"><div className={`rounded-lg border p-2 ${selected ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]' : 'border-white/10 bg-white/5 text-white/55'}`}><Icon className="h-4 w-4" /></div>{selected && <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/25 bg-[#10B981]/10 px-2 py-1 text-[9px] font-semibold uppercase tracking-wide text-emerald-200"><Check className="h-3 w-3" />Selected</span>}</div>
            <h2 className="mt-4 text-base font-bold">{mode.name}</h2><p className="mt-1 text-xs text-white/55">{mode.summary}</p><p className="mt-3 text-xs leading-relaxed text-white/65">{mode.details}</p>
          </button>;
        })}
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg"><div><p className="text-xs font-semibold uppercase tracking-wide text-white/45">{activeMode.name} workflow</p><h2 className="mt-1 text-sm font-semibold">What happens in this mode</h2></div><ol className="mt-4 grid gap-2 sm:grid-cols-3">{activeMode.path.map((step, index) => <li key={step} className="flex items-start gap-3 rounded-xl border border-white/5 bg-[#1F1F1F] p-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#224b55]/40 font-mono text-[10px] text-emerald-200">0{index + 1}</span><span className="pt-1 text-xs leading-relaxed text-white/65">{step}</span></li>)}</ol></section>
      {activeMode.id === 'hybrid' && pendingPost?.status === 'awaiting-approval' && <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4"><div><p className="text-xs font-semibold text-amber-100">Scheduled campaign is ready for approval</p><p className="mt-1 text-[10px] text-amber-100/65">Generated {pendingPost.mediaType === 'image' ? 'image' : 'video'} is prepared for {pendingPost.scheduledFor ? new Date(pendingPost.scheduledFor).toLocaleString() : 'the next scheduled slot'}.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={onOpenReview} className="rounded-lg border border-amber-200/20 px-3 py-2 text-xs font-semibold text-amber-50 hover:bg-amber-100/5">Review media</button>{!confirmClearPending ? <button type="button" disabled={Boolean(schedule.enabled)} onClick={() => setConfirmClearPending(true)} title={schedule.enabled ? 'Pause the schedule before clearing its prepared post' : 'Clear this prepared scheduled post'} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/55 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40">Clear prepared post</button> : <><span className="self-center text-[10px] text-amber-100/70">Clear this pending post?</span><button type="button" onClick={() => { onUpdate({ pendingScheduledPost: null, publishReview: { status: 'needs-review' } }); setConfirmClearPending(false); }} className="rounded-lg border border-rose-300/25 bg-rose-300/10 px-3 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-300/15">Confirm clear</button><button type="button" onClick={() => setConfirmClearPending(false)} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/55 hover:bg-white/5">Keep it</button></>}</div></section>}

      <section className={`space-y-5 rounded-2xl border p-5 shadow-lg ${schedule.enabled ? 'border-[#10B981]/45 bg-[#10B981]/[0.035]' : 'border-white/10 bg-[#262626]'}`}>
        <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-start gap-3"><span className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl border ${schedule.enabled ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]' : 'border-white/10 bg-white/5 text-white/45'}`}><Clock3 className="h-4 w-4" /></span><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold">Posting schedule</h2><span role="status" className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${schedule.enabled ? 'border-[#10B981]/30 bg-[#10B981]/10 text-emerald-200' : 'border-white/10 bg-white/5 text-white/45'}`}><span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${schedule.enabled ? 'bg-[#10B981]' : 'bg-white/30'}`} />{schedule.enabled ? 'Active' : 'Paused'}</span></div><p className="mt-1 max-w-2xl text-xs leading-relaxed text-white/50">{schedule.enabled ? `${activeMode.name} automation is active. The next post goes to ${selectedDestinationNames} at ${safeNextTime}. Settings are locked until you pause.` : `Schedule is paused. Edit the posting plan below, then activate it when you’re ready.`}</p></div></div><button type="button" aria-pressed={Boolean(schedule.enabled)} onClick={toggleSchedule} disabled={!schedule.enabled && !destinationsReady} title={!schedule.enabled && !destinationsReady ? 'Connect and select at least one destination first' : undefined} className={`inline-flex min-w-36 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${schedule.enabled ? 'border border-amber-300/25 bg-amber-300/10 text-amber-100 hover:bg-amber-300/15' : 'bg-[#10B981] text-[#101719] hover:bg-emerald-400'}`}>{schedule.enabled ? 'Pause schedule' : 'Activate schedule'}</button></div>
        {schedule.enabled && <p className="rounded-lg border border-[#10B981]/15 bg-[#10B981]/[0.04] px-3 py-2 text-[10px] text-emerald-100/70">Schedule is active for {activeMode.name} mode · {cadence} post{cadence === 1 ? '' : 's'} per week across {postingTimes.join(' and ')} · next run {safeNextTime} · {timezone}. Pause it before changing any schedule settings.</p>}
        <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-4 ${schedule.enabled ? 'opacity-55' : ''}`}>
          <label className="text-xs text-white/60">Posts per week<input disabled={Boolean(schedule.enabled)} type="number" min="1" max="21" step="1" value={cadence} onChange={(event) => updateSchedule({ postsPerWeek: Math.max(1, Math.min(21, Number(event.target.value) || 1)) })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed" /></label>
          <label className="text-xs text-white/60">First posting date<input aria-label="First posting date" type="date" min={localDateValue()} value={schedule.startDate || localDateValue()} disabled={Boolean(schedule.enabled)} onChange={(event) => event.target.value && updateSchedule({ startDate: event.target.value })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed" /><span className="mt-1.5 block text-[10px] text-white/35">The calendar sets the first posting date. Later posts follow your weekly cadence at the selected daily time slots.</span></label>
          <div className="text-xs text-white/60"><span>Daily posting times</span><div className="mt-2 space-y-2">{postingTimes.map((time, index) => <div key={`post-time-${index}`} className="flex items-center gap-2"><input aria-label={`Daily posting time ${index + 1}`} disabled={Boolean(schedule.enabled)} type="time" value={time} onChange={(event) => { const nextTimes = [...postingTimes]; nextTimes[index] = event.target.value || (index ? '20:00' : '10:00'); updateSchedule({ postingTimes: nextTimes }); }} className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed" />{index > 0 && <button type="button" disabled={Boolean(schedule.enabled)} onClick={() => updateSchedule({ postingTimes: postingTimes.filter((_, timeIndex) => timeIndex !== index) })} className="h-10 rounded-lg border border-white/10 px-2.5 text-[10px] font-semibold text-white/55 hover:bg-white/5 disabled:cursor-not-allowed">Remove</button>}</div>)}</div>{postingTimes.length < 2 && <button type="button" disabled={Boolean(schedule.enabled)} onClick={() => updateSchedule({ postingTimes: [...postingTimes, postingTimes[0] === '20:00' ? '07:00' : '20:00'] })} className="mt-2 rounded-lg border border-white/10 px-2.5 py-2 text-[10px] font-semibold text-emerald-200 hover:bg-white/5 disabled:cursor-not-allowed">+ Add another time</button>}</div>
          {activeMode.id !== 'manual' && <label className="text-xs text-white/60">Campaign media<select value={schedule.mediaType || 'video'} disabled={Boolean(schedule.enabled) || pendingPost?.status === 'awaiting-approval'} onChange={(event) => updateSchedule({ mediaType: event.target.value, ...(event.target.value === 'image' ? { destinations: selectedDestinations.filter((id) => id !== 'youtube') } : {}) })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"><option value="video">Short-form video</option><option value="image">Social image</option></select>{schedule.enabled ? <span className="mt-1.5 block text-[10px] text-amber-100/70">Pause the schedule above to change between video and image.</span> : pendingPost?.status === 'awaiting-approval' ? <span className="mt-1.5 block text-[10px] text-amber-100/70">Review or clear the prepared post above to change its media type.</span> : <span className="mt-1.5 block text-[10px] text-white/35">Choose whether this automation creates a short-form video or social image.</span>}</label>}
          {activeMode.id !== 'manual' && <div className="relative text-xs text-white/60"><span className="block">Social media</span><button type="button" aria-expanded={destinationsOpen} disabled={Boolean(schedule.enabled)} onClick={() => setDestinationsOpen((open) => !open)} className="mt-2 flex h-10 w-full items-center justify-between rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-left text-sm text-white focus:border-[#10B981] disabled:cursor-not-allowed disabled:opacity-50"><span className="truncate">{selectedDestinations.length ? selectedDestinationNames : 'Choose destinations'}</span><ChevronDown className={`h-4 w-4 shrink-0 text-white/45 transition ${destinationsOpen ? 'rotate-180' : ''}`} /></button>{destinationsOpen && !schedule.enabled && <div className="absolute z-20 mt-2 w-full rounded-xl border border-white/10 bg-[#202020] p-2 shadow-xl"><button type="button" onClick={() => toggleDestination('facebook')} className="flex w-full items-start gap-2 rounded-lg p-2 text-left hover:bg-white/5"><span className={`mt-0.5 flex h-4 w-4 items-center justify-center rounded border ${selectedDestinations.includes('facebook') ? 'border-[#10B981] bg-[#10B981]/15 text-emerald-200' : 'border-white/20'}`}>{selectedDestinations.includes('facebook') && <Check className="h-3 w-3" />}</span><Facebook className="mt-0.5 h-4 w-4 text-blue-300" /><span className="flex-1"><span className="block text-xs font-semibold text-white/80">Facebook Page</span><span className="mt-0.5 block text-[10px] text-white/40">{pages.some((page) => page.id === template.publishPageId) ? 'Connected' : 'Connect a Page and select it below'}</span></span></button><button type="button" disabled={schedule.mediaType === 'image' && !selectedDestinations.includes('youtube')} onClick={() => toggleDestination('youtube')} className="flex w-full items-start gap-2 rounded-lg p-2 text-left hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"><span className={`mt-0.5 flex h-4 w-4 items-center justify-center rounded border ${selectedDestinations.includes('youtube') ? 'border-[#10B981] bg-[#10B981]/15 text-emerald-200' : 'border-white/20'}`}>{selectedDestinations.includes('youtube') && <Check className="h-3 w-3" />}</span><Youtube className="mt-0.5 h-4 w-4 text-rose-400" /><span className="flex-1"><span className="block text-xs font-semibold text-white/80">YouTube</span><span className="mt-0.5 block text-[10px] text-white/40">{schedule.mediaType === 'image' ? 'Video campaigns only' : youtubeStatus.connected ? youtubeStatus.accountEmail || 'Connected' : 'Connect YouTube in Social Accounts'}</span></span></button>{!pages.some((page) => page.id === template.publishPageId) && selectedDestinations.includes('facebook') && <button type="button" onClick={onConnectSocials} className="mt-1 w-full rounded-lg border border-white/10 px-2.5 py-2 text-left text-[10px] font-semibold text-emerald-200 hover:bg-white/5">Connect social accounts</button>}{!youtubeStatus.connected && selectedDestinations.includes('youtube') && <button type="button" onClick={onConnectSocials} className="mt-1 w-full rounded-lg border border-white/10 px-2.5 py-2 text-left text-[10px] font-semibold text-emerald-200 hover:bg-white/5">Connect social accounts</button>}</div>}<p className="mt-1.5 text-[10px] text-white/35">Choose multiple connected accounts. YouTube is available for video campaigns.</p></div>}
          {automatedImage && <label className="text-xs text-white/60">Image generator<select value={imageSettings.model || 'gemini-3.1-flash-image'} disabled={Boolean(schedule.enabled)} onChange={(event) => onUpdate({ imageSettings: { ...imageSettings, model: event.target.value } })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"><option value="local-sample-renderer">Local sample renderer · free</option><option value="gemini-3.1-flash-image">Gemini image AI · may cost</option></select>{imageSettings.model === 'local-sample-renderer' && <span className="mt-1.5 block text-[10px] leading-relaxed text-white/40">Creates a branded sample graphic locally without an image API. In AI mode it will be published automatically at each scheduled slot.</span>}</label>}
          {activeMode.id !== 'manual' && !automatedImage && <label className="text-xs text-white/60">Short video model<select value={videoSettings.model || 'gemini-omni-1.2-flash'} disabled={Boolean(schedule.enabled)} onChange={(event) => onUpdate({ videoSettings: { ...videoSettings, model: event.target.value } })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"><option value="local-html-mp4">Local motion graphics · MP4 · free</option><option value="local-sample-renderer">Local sample renderer · WebM · free</option><option value="gemini-omni-1.2-flash" disabled={!googleConnected}>Gemini Omni 1.2 Flash · {googleConnected ? 'connected, paid' : 'connect provider first'}</option></select><span className="mt-1.5 block text-[10px] text-white/35">Choose a local renderer to test preparation, approval, scheduling, and publishing without video generation charges.</span></label>}
          <label className="text-xs text-white/60">Trend region<select value={schedule.region || 'NP'} disabled={Boolean(schedule.enabled)} onChange={(event) => updateSchedule({ region: event.target.value })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50">{[['NP', 'Nepal'], ['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia'], ['DE', 'Germany'], ['FR', 'France'], ['JP', 'Japan'], ['BR', 'Brazil']].map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
          {(activeMode.id === 'manual' || selectedDestinations.includes('facebook')) && <label className="text-xs text-white/60">Facebook Page<select value={template.publishPageId || ''} disabled={Boolean(schedule.enabled) || !pages.length} onChange={(event) => onUpdate({ publishPageId: event.target.value })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"><option value="">{pages.length ? 'Select a Page' : 'Connect a Page first'}</option>{pages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</select></label>}
          {activeMode.id !== 'manual' && <label className="text-xs text-white/60">Preparation lead time (hours)<input disabled={Boolean(schedule.enabled)} type="number" min="2" max="72" value={schedule.prepLeadHours || 24} onChange={(event) => updateSchedule({ prepLeadHours: Math.max(2, Math.min(72, Number(event.target.value) || 24)) })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed" /><span className="mt-1.5 block text-[10px] text-white/35">AI prepares content this many hours before each slot{activeMode.id === 'hybrid' ? ', then waits for your approval.' : ', then holds it for automatic publishing.'}</span></label>}
        </div>
        {activeMode.id !== 'manual' && <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
          <label className="text-xs text-white/60">Weekly generation spend cap (USD)<input disabled={Boolean(schedule.enabled)} type="number" min="0" max="1000" step="0.5" value={Number(schedule.weeklySpendCapUsd) || 0} onChange={(event) => updateSchedule({ weeklySpendCapUsd: Math.max(0, Number(event.target.value) || 0) })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none disabled:cursor-not-allowed" /><span className="mt-1 block text-[10px] text-white/35">{localHybridSample || localVideoSample ? 'Local sample mode has no generation charge; no spend cap is needed for the test.' : `Estimated ${hybridImage ? 'image' : 'clip'} generation: ~$${projectedWeeklyCost.toFixed(2)}/week. Set a cap at or above this estimate to allow automatic generation.`}</span></label>
          <div className="rounded-xl border border-white/5 bg-[#1F1F1F] p-3 text-xs text-white/55"><p className="font-semibold text-white/75">Auto workflow</p><p className="mt-1 leading-relaxed">{activeMode.id === 'hybrid' ? `AI prepares ${hybridImage ? 'an image' : 'scripts and videos'} before each scheduled slot. You approve from Media Preview; approved media publishes to ${selectedDestinationNames || 'your selected accounts'} at the slot time.` : `AI prepares and publishes ${automatedImage ? 'an image' : 'a video'} to ${selectedDestinationNames || 'your selected accounts'} at each slot without a separate approval step.`}</p></div>
        </div>}
        {isTimelineMode && <section aria-label={`${activeMode.name} campaign timeline`} className="space-y-3 rounded-xl border border-white/10 bg-[#1F1F1F] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-xs font-semibold text-white/80">Campaign timeline</h3><p className="mt-1 text-[10px] text-white/40">{activeMode.id === 'hybrid' ? 'Preparation, approval, and scheduled publishing' : 'Preparation, scheduled wait, and automatic publishing'}</p></div><span role="status" className={`rounded-full border px-2.5 py-1 text-[10px] font-medium ${schedule.lastError ? 'border-rose-300/20 bg-rose-300/5 text-rose-200' : automationRun ? 'border-[#10B981]/25 bg-[#10B981]/10 text-emerald-100' : (matchingHybridPending && template.publishReview?.status !== 'approved') || matchingAiPending ? 'border-amber-300/20 bg-amber-300/5 text-amber-100' : 'border-white/10 bg-white/[0.03] text-white/55'}`}>{timelineStatus}</span></div><div className="flex gap-1" aria-hidden="true">{timelineSteps.map((step, index) => <div key={step} className={`h-1.5 flex-1 rounded-full transition-colors ${schedule.enabled && (index <= completedThrough || index === timelineActiveIndex) ? (index === timelineActiveIndex && automationRun ? 'bg-[#10B981] animate-pulse' : 'bg-[#10B981]/70') : 'bg-white/10'}`} />)}</div><ol className={`grid gap-3 ${timelineSteps.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>{timelineSteps.map((step, index) => {
          const complete = schedule.enabled && index <= completedThrough;
          const current = schedule.enabled && index === timelineActiveIndex;
          return <li key={step} className="flex items-start gap-2"><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[9px] font-bold ${complete ? 'border-[#10B981]/40 bg-[#10B981]/15 text-emerald-200' : current ? 'border-[#10B981]/60 bg-[#10B981]/10 text-emerald-100' : 'border-white/10 bg-white/[0.03] text-white/35'}`}>{complete ? <Check className="h-3 w-3" /> : `0${index + 1}`}</span><span className={`pt-0.5 text-[10px] leading-snug ${current ? 'font-semibold text-white/85' : complete ? 'text-emerald-100/65' : 'text-white/40'}`}>{step}</span></li>;
        })}</ol>{matchingHybridPending && template.publishReview?.status !== 'approved' && <button type="button" onClick={onOpenReview} className="rounded-lg border border-amber-200/20 px-3 py-2 text-[10px] font-semibold text-amber-50 hover:bg-amber-100/5">Review prepared media</button>}</section>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-4"><div><p className="text-xs font-semibold text-white/75">{schedule.enabled ? 'Next scheduled post' : 'Schedule paused'}</p><p className="mt-1 text-[10px] text-white/40">{schedule.enabled ? safeNextTime : 'Turn on Schedule enabled to activate this campaign cadence.'} · {timezone}</p>{schedule.lastError && <p role="alert" className="mt-2 text-[10px] text-rose-200">Last run: {schedule.lastError}</p>}</div><p className="text-[10px] text-white/35">{cadence} post{cadence === 1 ? '' : 's'} per week · approximately every {(168 / cadence).toFixed(1)} hours</p></div>
      </section>
      {schedule.enabled && <p role="status" className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-xs leading-relaxed text-amber-100/80">The current prototype scheduler runs only while this app and development server are open. Reconnect Meta after a server restart. Production unattended scheduling needs an always-on background worker and durable token storage.</p>}
      {schedule.enabled && selectedDestinations.includes('facebook') && !template.publishPageId && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-xs text-rose-200">Select a Facebook Page above before scheduled posts can be published.</p>}
      {schedule.enabled && selectedDestinations.includes('youtube') && !youtubeStatus.connected && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-xs text-rose-200">Reconnect YouTube before scheduled publishing can continue.</p>}
      {schedule.enabled && activeMode.id !== 'manual' && !automatedImage && localVideoSample && <p role="status" className="rounded-xl border border-[#10B981]/20 bg-[#10B981]/5 p-4 text-xs text-emerald-100/80">Free scheduled video sample mode is active. The selected local renderer creates a branded sample without paid video generation; social publishing still uses your selected connected accounts.</p>}
      {schedule.enabled && localHybridSample && <p role="status" className="rounded-xl border border-[#10B981]/20 bg-[#10B981]/5 p-4 text-xs text-emerald-100/80">Free Hybrid test mode: trends, local sample drafting, image preview, approval, and the scheduled Facebook publish handoff are exercised without calling paid AI generation.</p>}
    </main>
  );
}

export default function OperationalModes(props) {
  return <OperationalModesBoundary templateId={props.template?.id} mode={props.template?.automationMode}>
    <OperationalModesContent {...props} />
  </OperationalModesBoundary>;
}
