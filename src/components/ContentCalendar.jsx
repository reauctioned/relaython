import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, ExternalLink, MoveRight, X } from 'lucide-react';

const STATUS_STYLES = {
  scheduled: 'border-emerald-300/20 bg-emerald-300/10 text-emerald-100',
  draft: 'border-sky-300/20 bg-sky-300/10 text-sky-100',
  published: 'border-white/10 bg-white/[0.06] text-white/70',
  failed: 'border-rose-300/20 bg-rose-300/10 text-rose-100',
};
const STATUS_DOTS = { scheduled: 'bg-emerald-300', draft: 'bg-sky-300', published: 'bg-white/50', failed: 'bg-rose-300' };
const STATUSES = ['scheduled', 'draft', 'published', 'failed'];

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function localInputValue(value) {
  const date = parseDate(value) || new Date(Date.now() + 60 * 60 * 1000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function collectEntries(templates) {
  const entries = [];
  for (const template of templates) {
    const schedule = template.automationSchedule || {};
    const pending = template.pendingScheduledPost;
    if (schedule.enabled && parseDate(schedule.nextRunAt)) {
      const awaitingApproval = pending?.scheduledFor === schedule.nextRunAt && pending.status === 'awaiting-approval';
      entries.push({
        id: `campaign-${template.id}`, template, kind: 'campaign', status: awaitingApproval ? 'draft' : 'scheduled',
        date: schedule.nextRunAt, reschedulable: true,
        title: `${awaitingApproval ? 'Needs approval' : 'Scheduled campaign'} · ${schedule.mediaType === 'image' ? 'Image' : 'Video'}`,
        detail: `${template.automationMode === 'ai' ? 'AI' : template.automationMode === 'hybrid' ? 'Hybrid' : 'Manual'} mode`,
      });
    }

    for (const reply of template.engagementQueue || []) {
      if (!['scheduled', 'published', 'failed'].includes(reply.status)) continue;
      const date = reply.status === 'scheduled' ? reply.scheduledAt : (reply.completedAt || reply.publishedAt || reply.scheduledAt);
      if (!parseDate(date)) continue;
      entries.push({
        id: `reply-${template.id}-${reply.id}`, replyId: reply.id, template, kind: 'reply', status: reply.status, date,
        reschedulable: reply.status === 'scheduled', title: `${reply.status === 'scheduled' ? 'Scheduled reply' : reply.status === 'published' ? 'Reply published' : 'Reply failed'}`,
        detail: `${reply.platform === 'youtube' ? 'YouTube' : 'Facebook'} · ${reply.pageName || reply.author || 'Social account'}`,
        error: reply.error,
      });
    }

    const publishes = template.publishEvents?.length ? template.publishEvents : (template.publishResult ? [template.publishResult] : []);
    const publishedMedia = new Set();
    for (const publish of publishes) {
      if (publish.mediaId && ['published', 'partial'].includes(publish.status)) publishedMedia.add(String(publish.mediaId));
      if (!['published', 'partial', 'failed'].includes(publish.status)) continue;
      const date = publish.status === 'failed' ? (publish.attemptedAt || publish.publishedAt) : (publish.publishedAt || publish.attemptedAt);
      if (!parseDate(date)) continue;
      entries.push({
        id: `publish-${template.id}-${publish.id || date}`, template, kind: 'publish',
        status: publish.status === 'failed' ? 'failed' : 'published', date, reschedulable: false,
        title: publish.status === 'failed' ? 'Publish failed' : publish.status === 'partial' ? 'Partially published' : 'Post published',
        detail: `${publish.mediaType === 'image' ? 'Image' : 'Video'}${publish.pageName ? ` · ${publish.pageName}` : ''}`,
        error: publish.error, permalinkUrl: publish.permalinkUrl,
      });
    }

    for (const [mediaType, key, eventsKey] of [['video', 'videoJob', 'videoEvents'], ['image', 'imageJob', 'imageEvents']]) {
      const jobs = template[eventsKey]?.length ? template[eventsKey] : (template[key] ? [template[key]] : []);
      for (const job of jobs) {
        if (!job?.createdAt) continue;
        const isPublished = [job.id, job.assetId].filter(Boolean).some((id) => publishedMedia.has(String(id)));
        if (isPublished) continue;
        if (job.status === 'failed') {
          entries.push({ id: `failed-${mediaType}-${template.id}-${job.id || job.createdAt}`, template, kind: 'job', status: 'failed', date: job.createdAt, title: `${mediaType === 'image' ? 'Image' : 'Video'} generation failed`, detail: job.model || '', error: job.error });
        } else if (job.status === 'completed') {
          entries.push({ id: `draft-${mediaType}-${template.id}-${job.id || job.createdAt}`, template, kind: 'media-draft', status: 'draft', date: job.calendarAt || null, createdAt: job.createdAt, jobId: job.id, mediaType, title: `${mediaType === 'image' ? 'Image' : 'Video'} draft`, detail: job.model || '', reschedulable: true });
        }
      }
    }

    const hasCompletedMediaDraft = entries.some((entry) => entry.template.id === template.id && entry.kind === 'media-draft');
    if (!hasCompletedMediaDraft && template.ideaBoard?.script?.trim()) {
      entries.push({ id: `draft-script-${template.id}`, template, kind: 'script-draft', status: 'draft', date: template.ideaBoard.calendarAt || null, createdAt: template.ideaBoard.scriptUpdatedAt || null, title: 'Script draft', detail: template.ideaBoard.generationMode === 'image' ? 'Image concept' : 'Video script', reschedulable: true });
    }
  }
  return entries;
}

function moveMonth(date, amount) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export default function ContentCalendar({ templates, onUpdateTemplate, onOpenTemplate, automationRuns = {} }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()));
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [dateValue, setDateValue] = useState('');
  const [error, setError] = useState('');

  const allEntries = useMemo(() => collectEntries(templates), [templates]);
  const visibleEntries = allEntries.filter((entry) => statusFilter === 'all' || entry.status === statusFilter);
  const datedEntries = visibleEntries.filter((entry) => parseDate(entry.date));
  const unscheduledDrafts = visibleEntries.filter((entry) => entry.status === 'draft' && !parseDate(entry.date));
  const entriesByDay = useMemo(() => {
    const map = new Map();
    for (const entry of datedEntries) {
      const day = localDateKey(parseDate(entry.date));
      map.set(day, [...(map.get(day) || []), entry]);
    }
    return map;
  }, [datedEntries]);

  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(monthStart);
  gridStart.setDate(monthStart.getDate() - ((monthStart.getDay() + 6) % 7));
  const calendarDays = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
  const selectedEntries = entriesByDay.get(selectedDate) || [];
  const monthCounts = Object.fromEntries(STATUSES.map((status) => [status, datedEntries.filter((entry) => { const date = parseDate(entry.date); return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth() && entry.status === status; }).length]));

  const openReschedule = (entry) => {
    setEditing(entry);
    setDateValue(localInputValue(entry.date));
    setError('');
  };

  const applyReschedule = (event) => {
    event.preventDefault();
    const template = templates.find((item) => item.id === editing?.template.id);
    const date = new Date(dateValue);
    if (!template || !Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) { setError('Choose a valid future date and time.'); return; }
    if (automationRuns[template.id]) { setError('Wait for this template’s active automation run to finish before rescheduling.'); return; }
    const iso = date.toISOString();
    if (editing.kind === 'campaign') {
      const pending = template.pendingScheduledPost;
      onUpdateTemplate(template.id, {
        automationSchedule: { ...template.automationSchedule, nextRunAt: iso },
        ...(pending?.scheduledFor === editing.date ? { pendingScheduledPost: { ...pending, scheduledFor: iso } } : {}),
      });
    } else if (editing.kind === 'reply') {
      onUpdateTemplate(template.id, { engagementQueue: (template.engagementQueue || []).map((reply) => reply.id === editing.replyId ? { ...reply, scheduledAt: iso } : reply) });
    } else if (editing.kind === 'script-draft') {
      onUpdateTemplate(template.id, { ideaBoard: { ...template.ideaBoard, calendarAt: iso } });
    } else if (editing.kind === 'media-draft') {
      const field = editing.mediaType === 'image' ? 'image' : 'video';
      const eventsKey = `${field}Events`;
      const jobKey = `${field}Job`;
      const matches = (job) => job && (editing.jobId ? job.id === editing.jobId : job.createdAt === editing.createdAt);
      const events = template[eventsKey] || [];
      onUpdateTemplate(template.id, {
        [eventsKey]: events.map((job) => matches(job) ? { ...job, calendarAt: iso } : job),
        ...(matches(template[jobKey]) ? { [jobKey]: { ...template[jobKey], calendarAt: iso } } : {}),
      });
    }
    setSelectedDate(localDateKey(date));
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setEditing(null);
  };

  const itemCard = (entry, compact = false) => <article key={entry.id} className={`rounded-lg border p-2.5 ${STATUS_STYLES[entry.status] || STATUS_STYLES.draft}`}>
    <div className="flex items-start justify-between gap-2"><button type="button" onClick={() => onOpenTemplate(entry.template.id)} className="min-w-0 text-left"><span className="block truncate text-[11px] font-semibold">{entry.title}</span><span className="mt-0.5 block truncate text-[9px] opacity-70">{entry.template.title} · {entry.detail}</span></button><span className="shrink-0 rounded-full border border-current/20 px-1.5 py-0.5 text-[8px] uppercase tracking-wide">{entry.status}</span></div>
    {!compact && <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><span className="inline-flex items-center gap-1 text-[9px] opacity-70"><Clock3 className="h-3 w-3" />{parseDate(entry.date)?.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) || 'No date assigned'}</span><div className="flex items-center gap-1">{entry.permalinkUrl && <a href={entry.permalinkUrl} target="_blank" rel="noreferrer" className="rounded-md p-1 opacity-70 hover:bg-black/10" aria-label="Open published post"><ExternalLink className="h-3 w-3" /></a>}{entry.reschedulable && <button type="button" disabled={Boolean(automationRuns[entry.template.id])} onClick={() => openReschedule(entry)} className="inline-flex items-center gap-1 rounded-md border border-current/20 px-2 py-1 text-[9px] font-semibold hover:bg-black/10 disabled:opacity-40">{entry.date ? 'Reschedule' : 'Set date'}<MoveRight className="h-3 w-3" /></button>}</div></div>}
    {entry.error && <p className="mt-2 line-clamp-2 text-[9px] opacity-70">{entry.error}</p>}
  </article>;

  return <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-5 py-7 sm:px-8">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Planning workspace</p><h1 className="mt-1 flex items-center gap-2 text-2xl font-bold"><CalendarDays className="h-6 w-6 text-[#10B981]" />Content Calendar</h1><p className="mt-2 max-w-2xl text-sm text-white/55">Track drafts, scheduled work, published posts, and failures across your templates. Move scheduled items or set a date for a draft.</p></div><label className="text-xs text-white/55">Show<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="ml-2 h-9 rounded-lg border border-white/10 bg-[#262626] px-3 text-xs text-white"><option value="all">All statuses</option>{STATUSES.map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}</select></label></header>
    <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">{STATUSES.map((status) => <div key={status} className={`rounded-xl border p-3 ${STATUS_STYLES[status]}`}><p className="text-[9px] font-semibold uppercase tracking-wide opacity-70">{status} this month</p><p className="mt-1 text-xl font-bold">{monthCounts[status]}</p></div>)}</section>
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#222626] shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5"><div className="flex items-center gap-2"><button type="button" aria-label="Previous month" onClick={() => { setMonth((current) => moveMonth(current, -1)); setSelectedDate(localDateKey(new Date(month.getFullYear(), month.getMonth() - 1, 1))); }} className="rounded-lg border border-white/10 p-2 text-white/65 hover:bg-white/5"><ChevronLeft className="h-4 w-4" /></button><h2 className="min-w-40 text-center text-sm font-semibold">{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><button type="button" aria-label="Next month" onClick={() => { setMonth((current) => moveMonth(current, 1)); setSelectedDate(localDateKey(new Date(month.getFullYear(), month.getMonth() + 1, 1))); }} className="rounded-lg border border-white/10 p-2 text-white/65 hover:bg-white/5"><ChevronRight className="h-4 w-4" /></button></div><button type="button" onClick={() => { const today = new Date(); setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedDate(localDateKey(today)); }} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-semibold text-white/65 hover:bg-white/5">Today</button></div>
      <div className="overflow-x-auto"><div className="min-w-[700px]">
        <div className="grid grid-cols-7 border-b border-white/5">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <div key={day} className="px-2 py-2 text-center text-[9px] font-semibold uppercase tracking-wide text-white/35">{day}</div>)}</div>
        <div className="grid grid-cols-7">{calendarDays.map((date) => { const dayKey = localDateKey(date); const dayEntries = entriesByDay.get(dayKey) || []; const isSelected = dayKey === selectedDate; const inMonth = date.getMonth() === month.getMonth(); return <div key={dayKey} className={`min-h-24 border-b border-r border-white/5 p-1.5 ${inMonth ? 'bg-transparent' : 'bg-black/10'} ${isSelected ? 'ring-1 ring-inset ring-[#10B981]/60 bg-[#10B981]/[0.04]' : ''}`}><button type="button" onClick={() => setSelectedDate(dayKey)} className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full text-[10px] ${dayKey === localDateKey(new Date()) ? 'bg-[#10B981] font-bold text-[#101719]' : inMonth ? 'text-white/75 hover:bg-white/10' : 'text-white/25'}`}>{date.getDate()}</button><div className="space-y-1">{dayEntries.slice(0, 2).map((entry) => <button key={entry.id} type="button" title={`${entry.status}: ${entry.title} · ${entry.template.title}`} onClick={() => setSelectedDate(dayKey)} className={`flex w-full items-center gap-1.5 truncate rounded px-1.5 py-1 text-left text-[8px] ${STATUS_STYLES[entry.status]}`}><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOTS[entry.status]}`} /><span className="truncate">{entry.template.code} · {entry.title}</span></button>)}{dayEntries.length > 2 && <button type="button" onClick={() => setSelectedDate(dayKey)} className="px-1.5 text-[8px] text-white/45">+{dayEntries.length - 2} more</button>}</div></div>; })}</div>
      </div></div>
      <div className="grid gap-5 border-t border-white/10 p-4 sm:p-5 lg:grid-cols-[1fr_0.8fr]">
        <section className="space-y-3"><div><h3 className="text-sm font-semibold">{new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h3><p className="mt-1 text-[10px] text-white/40">{selectedEntries.length} item{selectedEntries.length === 1 ? '' : 's'} on this date</p></div>{selectedEntries.length ? <div className="space-y-2">{selectedEntries.map((entry) => itemCard(entry))}</div> : <p className="rounded-lg border border-dashed border-white/10 p-5 text-center text-xs text-white/40">Nothing on this date. Select another day or use the draft list to plan content.</p>}</section>
        <section className="space-y-3"><div><h3 className="text-sm font-semibold">Drafts without a date</h3><p className="mt-1 text-[10px] text-white/40">Set a planned date; drafts remain drafts until you schedule or publish them from their template.</p></div>{unscheduledDrafts.length ? <div className="max-h-80 space-y-2 overflow-y-auto">{unscheduledDrafts.map((entry) => itemCard(entry))}</div> : <p className="rounded-lg border border-dashed border-white/10 p-5 text-center text-xs text-white/40">No undated drafts.</p>}</section>
      </div>
    </section>
    {editing && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="calendar-reschedule-title"><form onSubmit={applyReschedule} className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#222626] p-5 shadow-2xl"><div className="flex items-start justify-between gap-3"><div><p className="text-[9px] font-semibold uppercase tracking-wide text-[#10B981]">{editing.status === 'draft' && !editing.date ? 'Plan draft date' : 'Move calendar item'}</p><h2 id="calendar-reschedule-title" className="mt-1 text-lg font-bold">{editing.title}</h2><p className="mt-1 text-xs text-white/45">{editing.template.title} · {editing.detail}</p></div><button type="button" aria-label="Close reschedule dialog" onClick={() => setEditing(null)} className="rounded-lg p-2 text-white/45 hover:bg-white/5 hover:text-white"><X className="h-4 w-4" /></button></div><label className="block text-xs text-white/60">Date and time<input autoFocus type="datetime-local" min={localInputValue(new Date(Date.now() + 60_000))} value={dateValue} onChange={(event) => setDateValue(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none" /></label>{error && <p role="alert" className="text-xs text-rose-200">{error}</p>}<p className="text-[10px] leading-relaxed text-white/40">Moving a scheduled campaign updates its next automation slot. Moving a reply updates its queued publish time. Setting a draft date only plans the content; it does not publish it.</p><div className="flex justify-end gap-2 border-t border-white/10 pt-3"><button type="button" onClick={() => setEditing(null)} className="rounded-lg px-3 py-2 text-xs font-semibold text-white/55 hover:bg-white/5">Cancel</button><button type="submit" className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#101719] hover:bg-emerald-400">Save date</button></div></form></div>}
  </main>;
}
