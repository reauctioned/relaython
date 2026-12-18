import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, ExternalLink, GripVertical, Link2, LoaderCircle, Plus, Radar, Trash2 } from 'lucide-react';
import { getSelectedTextModel } from '../lib/aiProvider';

const PRIORITIES = [
  { id: 'primary', label: 'Primary', note: 'Strongest reference' },
  { id: 'secondary', label: 'Secondary', note: 'Supporting reference' },
  { id: 'subtle', label: 'Subtle', note: 'Light influence' },
];
const ELEMENTS = [
  ['visual-style', 'Visual style'], ['colors', 'Colors'], ['composition', 'Composition'],
  ['typography', 'Typography'], ['tone', 'Tone of voice'], ['pacing', 'Pacing'],
  ['storytelling', 'Storytelling'], ['concept', 'Campaign concept'],
];

function normalizeReferences(value) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [];
}

export default function InspirationTracker({ template, onUpdate, onOpenIdeas }) {
  const [references, setReferences] = useState(() => normalizeReferences(template.inspirationReferences));
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionError, setSuggestionError] = useState('');
  const [suggestedElements, setSuggestedElements] = useState([]);
  const [suggestedPalette, setSuggestedPalette] = useState([]);
  const [suggestionEvidence, setSuggestionEvidence] = useState('');
  const lastSuggestedUrl = useRef('');
  const labelEdited = useRef(false);
  const notesEdited = useRef(false);
  const draggedId = useRef('');

  useEffect(() => setReferences(normalizeReferences(template.inspirationReferences)), [template.id, template.inspirationReferences]);

  useEffect(() => {
    let parsed;
    try { parsed = new URL(url.trim()); } catch { return undefined; }
    if (!['http:', 'https:'].includes(parsed.protocol) || lastSuggestedUrl.current === parsed.href) return undefined;
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      lastSuggestedUrl.current = parsed.href;
      setSuggesting(true);
      setSuggestionError('');
      try {
        const response = await fetch('/api/inspiration-suggest', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
          body: JSON.stringify({ url: parsed.href, template: { title: template.title, description: template.description, tags: template.tags }, model: getSelectedTextModel() }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not suggest reference details.');
        if (!labelEdited.current) setLabel(result.name || parsed.hostname.replace(/^www\./, ''));
        if (!notesEdited.current) setNotes(result.notes || '');
        setSuggestedElements(Array.isArray(result.elements) ? result.elements.filter((item) => ELEMENTS.some(([id]) => id === item)) : ['visual-style']);
        setSuggestedPalette(Array.isArray(result.palette) ? result.palette : []);
        setSuggestionEvidence(result.evidenceCount ? `Analyzed ${result.evidenceCount} recent public posts with ${result.evidenceSource || 'the connected source'}.` : '');
      } catch (suggestError) {
        if (suggestError.name !== 'AbortError') setSuggestionError(suggestError.message || 'AI suggestions are unavailable. You can fill these fields in yourself.');
      } finally { if (!controller.signal.aborted) setSuggesting(false); }
    }, 700);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [url, template.title, template.description, template.tags]);

  const save = (next) => {
    setReferences(next);
    onUpdate({ inspirationReferences: next });
  };

  const addReference = (event) => {
    event.preventDefault();
    setError('');
    let parsed;
    try { parsed = new URL(url.trim()); } catch { setError('Enter a valid public http or https link.'); return; }
    if (!['http:', 'https:'].includes(parsed.protocol)) { setError('Only http and https links are supported.'); return; }
    const reference = {
      id: `inspiration-${Date.now()}`, url: parsed.href,
      label: label.trim() || parsed.hostname.replace(/^www\./, ''), notes: notes.trim(),
      palette: suggestedPalette,
      priority: references.length ? 'secondary' : 'primary', influence: 50,
      elements: suggestedElements.length ? suggestedElements : ['visual-style'],
      included: true, addedAt: new Date().toISOString(),
    };
    save([reference, ...references].slice(0, 50));
    setUrl(''); setLabel(''); setNotes(''); setSuggestedElements([]); setSuggestedPalette([]); setSuggestionEvidence(''); setSuggestionError('');
    lastSuggestedUrl.current = ''; labelEdited.current = false; notesEdited.current = false;
  };

  const updateReference = (id, updates) => save(references.map((reference) => reference.id === id ? { ...reference, ...updates } : reference));
  const removeReference = (id) => save(references.filter((reference) => reference.id !== id));
  const useReference = (reference) => {
    updateReference(reference.id, { included: true });
    onOpenIdeas();
  };
  const toggleElement = (reference, element) => {
    const elements = reference.elements || [];
    updateReference(reference.id, { elements: elements.includes(element) ? elements.filter((item) => item !== element) : [...elements, element] });
  };
  const reorderReference = (fromId, toId) => {
    if (!fromId || fromId === toId) return;
    const from = references.findIndex((reference) => reference.id === fromId);
    const to = references.findIndex((reference) => reference.id === toId);
    if (from < 0 || to < 0) return;
    const next = [...references];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const ranked = next.map((reference, index) => ({ ...reference, priority: index === 0 ? 'primary' : index === 1 ? 'secondary' : 'subtle' }));
    if (typeof document.startViewTransition === 'function') document.startViewTransition(() => save(ranked));
    else save(ranked);
  };

  return <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:px-10">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Campaign insights · {template.code}</p><h1 className="mt-1 text-2xl font-bold">Inspiration Tracker</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Add a link for AI suggestions, then arrange references from strongest to lightest influence.</p></div>
      <span className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/20 bg-[#10B981]/5 px-3 py-1.5 text-[10px] font-semibold text-emerald-200"><Radar className="h-3.5 w-3.5" />{references.filter((reference) => reference.included !== false).length} active · {references.length} saved</span>
    </header>

    <form onSubmit={addReference} className="space-y-4 rounded-2xl border border-white/10 bg-[#262626] p-5 shadow-lg">
      <div><h2 className="text-sm font-semibold">Add a reference</h2><p className="mt-1 text-xs text-white/45">Paste a public Facebook Page link. Recent public posts are analyzed with Apify, then AI suggests creative cues grounded in that content.</p></div>
      <div className="grid gap-3 md:grid-cols-[1.4fr_0.8fr]">
        <label className="text-xs text-white/60">Public Facebook Page link<input type="url" required value={url} onChange={(event) => { setUrl(event.target.value); labelEdited.current = false; notesEdited.current = false; lastSuggestedUrl.current = ''; setLabel(''); setNotes(''); setSuggestedElements([]); setSuggestedPalette([]); setSuggestionEvidence(''); }} placeholder="https://www.facebook.com/brand" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label>
        <label className="text-xs text-white/60">Brand or reference name<input value={label} onChange={(event) => { setLabel(event.target.value); labelEdited.current = true; }} maxLength={100} placeholder={suggesting ? 'Finding brand name…' : 'Suggested from link'} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label>
      </div>
      <label className="block text-xs text-white/60">What do you want to take inspiration from?<textarea rows={3} value={notes} onChange={(event) => { setNotes(event.target.value); notesEdited.current = true; }} maxLength={600} placeholder={suggesting ? 'AI is drafting relevant inspiration notes…' : 'AI suggests useful creative qualities from the link.'} className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-xs leading-relaxed text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label>
      {suggesting && <p role="status" className="inline-flex items-center gap-2 text-[10px] text-emerald-200"><LoaderCircle className="h-3.5 w-3.5 animate-spin" />Suggesting a name, creative cues, and elements from the link…</p>}
      {suggestionEvidence && <p role="status" className="rounded-lg border border-[#10B981]/15 bg-[#10B981]/5 p-3 text-[10px] text-emerald-100/75">{suggestionEvidence} The suggestion is based on those posts, not just the URL.</p>}
      {suggestionError && <p role="status" className="rounded-lg border border-amber-300/20 bg-amber-300/5 p-3 text-[10px] text-amber-100/80">{suggestionError} You can still save the link and edit details manually.</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-200">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3"><p className="max-w-xl text-[10px] leading-relaxed text-white/35">AI suggestions depend on the reference URL and known public information; confirm them before use. This tracker does not scrape or copy posts.</p><button type="submit" disabled={!url.trim() || references.length >= 50 || suggesting} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#10B981] px-4 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"><Plus className="h-3.5 w-3.5" />Save reference</button></div>
    </form>

    <section className="space-y-3">
      <div><h2 className="text-sm font-semibold">Saved inspiration</h2><p className="mt-1 text-xs text-white/45">Drag cards to change their priority. The top reference is strongest; cards slide into their new positions.</p></div>
      {references.length ? <div className="grid gap-3">{references.map((reference, index) => <article key={reference.id} draggable onDragStart={(event) => { draggedId.current = reference.id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', reference.id); }} onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }} onDrop={(event) => { event.preventDefault(); reorderReference(event.dataTransfer.getData('text/plain') || draggedId.current, reference.id); draggedId.current = ''; }} onDragEnd={() => { draggedId.current = ''; }} style={{ viewTransitionName: `inspiration-${reference.id}` }} className={`space-y-4 rounded-2xl border bg-[#262626] p-4 shadow-lg transition-[opacity,border-color] duration-300 ${reference.included === false ? 'border-white/10 opacity-65' : 'border-white/15'}`}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex items-center gap-1"><span className="cursor-grab touch-none rounded-md p-1 text-white/35 hover:bg-white/5 hover:text-white/70" aria-label={`Drag to reorder ${reference.label}`} title="Drag to change priority"><GripVertical className="h-4 w-4" /></span><span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/5 px-1.5 text-[9px] font-bold text-white/50">{index + 1}</span></div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-2 text-[#10B981]"><Link2 className="h-4 w-4" /></div>
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-sm font-semibold">{reference.label}</h3><span className="rounded-full border border-[#10B981]/20 bg-[#10B981]/5 px-2 py-0.5 text-[9px] font-semibold text-emerald-200">{PRIORITIES.find((priority) => priority.id === (reference.priority || 'secondary'))?.label || 'Secondary'} priority</span>{reference.included === false && <span className="text-[9px] text-white/40">Not used in brief</span>}</div><a href={reference.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[10px] text-emerald-300 hover:text-emerald-200"><span className="truncate">{reference.url}</span><ExternalLink className="h-3 w-3 shrink-0" /></a></div>
          <div className="flex gap-1"><button type="button" onClick={() => index > 0 && reorderReference(reference.id, references[index - 1].id)} disabled={index === 0} aria-label={`Move ${reference.label} up`} className="rounded-lg p-2 text-white/35 hover:bg-white/5 hover:text-white disabled:opacity-20"><ArrowUp className="h-4 w-4" /></button><button type="button" onClick={() => index < references.length - 1 && reorderReference(reference.id, references[index + 1].id)} disabled={index === references.length - 1} aria-label={`Move ${reference.label} down`} className="rounded-lg p-2 text-white/35 hover:bg-white/5 hover:text-white disabled:opacity-20"><ArrowDown className="h-4 w-4" /></button><button type="button" onClick={() => removeReference(reference.id)} aria-label={`Remove ${reference.label}`} className="rounded-lg p-2 text-white/35 hover:bg-rose-400/10 hover:text-rose-200"><Trash2 className="h-4 w-4" /></button></div>
        </div>
        <div className="grid gap-4 md:grid-cols-[220px_1fr]"><label className="text-[10px] text-white/50">Influence priority<select value={reference.priority || 'secondary'} onChange={(event) => updateReference(reference.id, { priority: event.target.value })} className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white focus:border-[#10B981] focus:outline-none">{PRIORITIES.map((priority) => <option key={priority.id} value={priority.id}>{priority.label} · {priority.note}</option>)}</select></label><label className="text-[10px] text-white/50">How much influence? <span className="ml-1 font-mono text-emerald-200">{reference.influence ?? 50}%</span><input aria-label={`Influence percentage for ${reference.label}`} type="range" min="0" max="100" step="5" value={reference.influence ?? 50} onChange={(event) => updateReference(reference.id, { influence: Number(event.target.value) })} className="mt-3 block w-full accent-[#10B981]" /><span className="flex justify-between text-[9px] text-white/30"><span>Subtle</span><span>Strong</span></span></label></div>
        <fieldset><legend className="text-[10px] text-white/50">Elements to take inspiration from</legend><div className="mt-2 flex flex-wrap gap-2">{ELEMENTS.map(([id, title]) => { const active = (reference.elements || []).includes(id); return <label key={id} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] transition ${active ? 'border-[#10B981]/35 bg-[#10B981]/10 text-emerald-100' : 'border-white/10 bg-[#1F1F1F] text-white/50 hover:border-white/20'}`}><input type="checkbox" checked={active} onChange={() => toggleElement(reference, id)} className="accent-[#10B981]" />{title}</label>; })}</div></fieldset>
        <label className="block text-[10px] text-white/50">Creative notes<textarea rows={2} maxLength={600} value={reference.notes || ''} onChange={(event) => updateReference(reference.id, { notes: event.target.value })} placeholder="What feels distinctive? What could your brand adapt?" className="mt-1.5 w-full resize-y rounded-lg border border-white/10 bg-[#1F1F1F] p-2.5 text-xs text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></label>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3"><label className="inline-flex items-center gap-2 text-[10px] text-white/55"><input type="checkbox" checked={reference.included !== false} onChange={(event) => updateReference(reference.id, { included: event.target.checked })} className="accent-[#10B981]" />Use in this campaign brief</label><button type="button" onClick={() => useReference(reference)} className="inline-flex items-center gap-2 rounded-lg border border-[#10B981]/25 bg-[#10B981]/5 px-3 py-2 text-[11px] font-semibold text-emerald-100 hover:bg-[#10B981]/10">Open Idea Board with inspiration<ArrowRight className="h-3.5 w-3.5" /></button></div>
      </article>)}</div> : <div className="rounded-2xl border border-dashed border-white/15 bg-[#262626] p-8 text-center"><Link2 className="mx-auto h-6 w-6 text-white/25" /><p className="mt-3 text-xs font-semibold text-white/65">No references saved yet</p><p className="mt-1 text-[10px] text-white/40">Add an account, post, or website above to start a swipe file for this template.</p></div>}
    </section>
  </main>;
}
