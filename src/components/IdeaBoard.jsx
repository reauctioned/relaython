import React, { useEffect, useState } from 'react';
import { ArrowRight, Bot, ExternalLink, LoaderCircle, MessageSquareText, Plus, Send, Sparkles, UserRound, X } from 'lucide-react';
import { getSelectedTextModel } from '../lib/aiProvider';

const INSPIRATION_ELEMENT_LABELS = {
  'visual-style': 'Visual style', colors: 'Colors', composition: 'Composition', typography: 'Typography',
  tone: 'Tone of voice', pacing: 'Pacing', storytelling: 'Storytelling', concept: 'Campaign concept',
};

export default function IdeaBoard({ template, onUpdate, onContinue, onOpenInspiration }) {
  const [prompt, setPrompt] = useState(() => template.ideaBoard?.pendingPrompt || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [maxOutputTokens, setMaxOutputTokens] = useState(700);
  const [keywordInput, setKeywordInput] = useState('');
  const generationMode = template.ideaBoard?.generationMode || 'video';
  const outputTokenLimit = generationMode === 'video' ? Math.max(300, Math.min(2300, maxOutputTokens)) : Math.min(1400, Math.max(300, maxOutputTokens));
  const messages = template.ideaBoard?.messages || [];
  const script = template.ideaBoard?.script || '';
  useEffect(() => {
    const pendingPrompt = template.ideaBoard?.pendingPrompt;
    if (!pendingPrompt) return;
    setPrompt(pendingPrompt);
    onUpdate({ ideaBoard: { ...template.ideaBoard, pendingPrompt: '' } });
  }, [template.id, template.ideaBoard?.pendingPrompt]);
  const activeInspirations = (template.inspirationReferences || [])
    .filter((reference) => reference?.included !== false && Number(reference?.influence ?? 50) > 0 && (reference?.elements?.length ?? 1) > 0)
    .map((reference, index) => ({ ...reference, order: index + 1, influence: Number(reference.influence ?? 50), elements: reference.elements?.length ? reference.elements : ['visual-style'] }));

  const generate = async (event) => {
    event.preventDefault();
    const brief = prompt.trim();
    if (!brief || busy) return;
    setPrompt('');
    setError('');
    setBusy(true);
    const modeMessages = (template.ideaBoard?.generationMode || 'video') === generationMode ? messages : [];
    const modeHistory = modeMessages.slice(-4).map((item) => ({
      role: item.role === 'assistant' ? 'assistant' : 'user',
      content: String(item.content || '').slice(0, 1600),
    }));
    onUpdate({ ideaBoard: { ...template.ideaBoard, generationMode, messages: [...modeMessages, { role: 'user', content: brief }] } });
    try {
      // Saved templates can include large activity logs, generated media metadata,
      // and uploaded brand assets. Send only the campaign context the scriptwriter uses.
      const style = template.styleVault || {};
      const compactTemplate = {
        title: String(template.title || '').slice(0, 120),
        description: String(template.description || '').slice(0, 600),
        tone: String(template.tone || '').slice(0, 240),
        tags: String(template.tags || '').slice(0, 300),
        trendKeywords: (template.trendKeywords || []).slice(0, 20).map((item) => String(item).slice(0, 80)),
        trendAngles: Object.fromEntries(Object.entries(template.trendAngles || {}).slice(0, 20).map(([key, value]) => [String(key).slice(0, 80), String(value).slice(0, 300)])),
        styleVault: {
          voice: String(style.voice || '').slice(0, 500),
          visualStyle: String(style.visualStyle || '').slice(0, 600),
          preferredPhrases: String(style.preferredPhrases || '').slice(0, 400),
          avoidList: String(style.avoidList || '').slice(0, 400),
          colorCues: String(style.colorCues || '').slice(0, 240),
        },
      };
      const compactInspirations = (template.inspirationReferences || []).slice(0, 12).map((reference) => ({
        id: String(reference.id || '').slice(0, 100),
        label: String(reference.label || '').slice(0, 100),
        url: String(reference.url || '').slice(0, 300),
        included: reference.included !== false,
        priority: String(reference.priority || '').slice(0, 20),
        influence: Number(reference.influence ?? 50),
        elements: (reference.elements || []).slice(0, 8).map((item) => String(item).slice(0, 50)),
        notes: String(reference.notes || '').slice(0, 400),
        palette: Array.isArray(reference.palette) ? reference.palette.slice(0, 5).map((color) => ({ name: String(color.name || '').slice(0, 40), hex: String(color.hex || '').slice(0, 7) })) : [],
      }));
      const requestBody = JSON.stringify({
        prompt: brief,
        template: compactTemplate,
        inspirationReferences: compactInspirations,
        history: modeHistory,
        maxOutputTokens: outputTokenLimit,
        generationMode,
        model: getSelectedTextModel(),
      });
      const response = await fetch('/api/idea-board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestBody,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Script generation failed.');
      onUpdate({ ideaBoard: {
        ...template.ideaBoard,
        script: result.text,
        scriptUpdatedAt: new Date().toISOString(),
        calendarAt: null,
        usage: result.usage,
        model: result.model,
        generationMode,
        messages: [...modeMessages, { role: 'user', content: brief }, { role: 'assistant', content: result.text }],
      } });
    } catch (generationError) {
      setError(generationError.message);
      onUpdate({ ideaBoard: { ...template.ideaBoard, generationMode, messages: [...modeMessages, { role: 'user', content: brief }] } });
    } finally {
      setBusy(false);
    }
  };

  const clearConversation = () => onUpdate({ ideaBoard: { messages: [], script: '', scriptUpdatedAt: null, calendarAt: null, usage: null, model: null, generationMode } });
  const addKeyword = () => {
    const keyword = keywordInput.trim().slice(0, 80);
    if (!keyword || (template.trendKeywords || []).some((item) => item.toLocaleLowerCase() === keyword.toLocaleLowerCase())) return;
    onUpdate({ trendKeywords: [...(template.trendKeywords || []), keyword].slice(0, 20) });
    setKeywordInput('');
  };
  const removeKeyword = (keyword) => onUpdate({ trendKeywords: (template.trendKeywords || []).filter((item) => item !== keyword) });

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">{template.code} · {template.title}</p><h1 className="mt-1 text-2xl font-bold">Idea Board</h1><p className="mt-2 max-w-2xl text-sm text-white/60">Shape a video script or an image concept, then carry the draft into its creation workspace.</p></div>
        <div className="rounded-xl border border-white/10 bg-[#262626] px-3 py-2 text-right"><span className="block text-[10px] uppercase tracking-wide text-white/40">Script model</span><span className="text-xs font-semibold text-white/80">Gemini 3.5 Flash</span><span className="block text-[10px] text-emerald-300">Free API tier*</span></div>
      </header>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#262626] p-3"><span className="mr-2 text-xs text-white/50">Create an idea for</span>{[['video', 'Short-form video'], ['image', 'Social image']].map(([mode, label]) => <button key={mode} type="button" onClick={() => onUpdate({ ideaBoard: { ...template.ideaBoard, generationMode: mode } })} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${generationMode === mode ? 'bg-[#10B981] text-[#101719]' : 'border border-white/10 text-white/60 hover:bg-white/5 hover:text-white'}`}>{label}</button>)}<span className="ml-auto text-[10px] text-white/35">Changing modes starts a new conversation context.</span></div>
      {script && !busy && <section className="idea-board-continue-enter flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#10B981]/25 bg-[#10B981]/[0.08] p-4 shadow-lg shadow-black/10"><div><p className="text-xs font-semibold text-emerald-200">Latest {generationMode === 'image' ? 'image concept' : 'script'} is ready</p><p className="mt-1 text-[11px] text-white/50">Continue with this draft in the matching creation workspace.</p></div><button onClick={onContinue} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#101719] transition hover:bg-emerald-400">Continue to Create {generationMode === 'image' ? 'Image' : 'Video'}<ArrowRight className="h-4 w-4" /></button></section>}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#262626] shadow-lg">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div className="flex items-center gap-2 text-sm font-semibold"><MessageSquareText className="h-4 w-4 text-[#10B981]" />Campaign conversation</div><button type="button" onClick={clearConversation} disabled={!messages.length} className="rounded-lg px-2 py-1 text-xs text-white/45 transition hover:bg-white/5 hover:text-white disabled:opacity-30">Clear conversation</button></div>
        <div className="max-h-[430px] min-h-64 space-y-5 overflow-y-auto p-5 sm:p-6">
          {!messages.length && <div className="flex min-h-52 flex-col items-center justify-center text-center"><div className="mb-4 rounded-xl border border-[#10B981]/20 bg-[#10B981]/10 p-3"><Sparkles className="h-5 w-5 text-[#10B981]" /></div><h2 className="text-sm font-semibold">{generationMode === 'image' ? 'What should this image communicate?' : 'What should this video be about?'}</h2><p className="mt-2 max-w-md text-xs leading-relaxed text-white/45">{generationMode === 'image' ? 'Describe the subject, audience, and visual feeling. Shape a ready-to-use image prompt, then send it to Create Image.' : 'Describe the audience, the main idea, and the feeling you want. Ask for a script, revise it together, then send it to Create Video.'}</p><div className="mt-4 flex flex-wrap justify-center gap-2">{(generationMode === 'image' ? ['A polished product hero image', 'A customer story visual', 'A seasonal campaign graphic'] : ['Explain a product simply', 'Tell a customer story', 'Make a 20-second launch teaser']).map((idea) => <button key={idea} onClick={() => setPrompt(idea)} className="rounded-lg border border-white/10 bg-[#1F1F1F] px-3 py-2 text-[11px] text-white/60 transition hover:border-[#10B981]/50 hover:text-white">{idea}</button>)}</div></div>}
          {messages.map((message, index) => <article key={`${index}-${message.role}`} className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}><div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${message.role === 'assistant' ? 'bg-[#224b55]' : 'bg-white/10'}`}>{message.role === 'assistant' ? <Bot className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}</div><div className={`max-w-[85%] rounded-2xl px-4 py-3 ${message.role === 'assistant' ? 'bg-white/[0.05]' : 'bg-[#224b55]/50'}`}><p className="whitespace-pre-wrap text-sm leading-relaxed text-white/85">{message.content}</p></div></article>)}
          {busy && <div className="flex items-center gap-3 text-xs text-white/50"><LoaderCircle className="h-4 w-4 animate-spin text-[#10B981]" />{generationMode === 'image' ? 'Writing an image prompt for this template…' : 'Writing a script for this template…'}</div>}
        </div>
        {error && <div role="alert" className="mx-5 mb-3 rounded-lg border border-rose-400/20 bg-rose-400/5 px-3 py-2 text-xs text-rose-200">{error}</div>}
        <form onSubmit={generate} className="border-t border-white/10 bg-[#262626] p-4 sm:p-5">
          <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={3} maxLength={2000} placeholder={generationMode === 'image' ? 'E.g. Create a clean, optimistic product image for a small business analytics launch. Show a founder at their desk with warm natural light, using our brand palette.' : 'E.g. Write a 20-second Reel explaining how our analytics dashboard helps small teams spot wasted ad spend. Keep it practical, no hype.'} className="w-full resize-y rounded-xl border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-[11px] text-white/50">Draft detail<input type="range" min="300" max={generationMode === 'video' ? 2300 : 1400} step="100" value={outputTokenLimit} onChange={(event) => setMaxOutputTokens(Number(event.target.value))} className="w-24 accent-[#10B981]" /><span className="font-mono">{outputTokenLimit} tokens max</span></label><button disabled={!prompt.trim() || busy} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#101719] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40">{busy ? 'Generating…' : generationMode === 'image' ? 'Generate image prompt' : 'Generate / reply'}<Send className="h-3.5 w-3.5" /></button></div>
        </form>
      </div>
      <section className="space-y-3 rounded-xl border border-[#10B981]/20 bg-[#10B981]/5 p-4"><div><p className="text-xs font-semibold text-emerald-100">Keywords guiding this chatbot</p><p className="mt-1 text-[10px] text-white/45">Add several topics or remove any that don’t fit. The chatbot receives the full selected set.</p></div><div className="flex flex-wrap gap-2">{template.trendKeywords?.length ? template.trendKeywords.map((keyword) => <span key={keyword} className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/20 bg-black/10 py-1 pl-2.5 pr-1.5 text-[10px] text-emerald-50/80">{keyword}<button type="button" aria-label={`Remove ${keyword}`} onClick={() => removeKeyword(keyword)} className="rounded-full p-0.5 text-white/45 hover:bg-white/10 hover:text-white"><X className="h-3 w-3" /></button></span>) : <span className="text-[10px] text-white/40">No keywords selected yet. Add some here or choose trends in Trend Radar.</span>}</div><div className="flex max-w-xl gap-2"><input value={keywordInput} onChange={(event) => setKeywordInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addKeyword(); } }} maxLength={80} placeholder="Add a keyword or topic" className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /><button type="button" onClick={addKeyword} disabled={!keywordInput.trim() || (template.trendKeywords || []).length >= 20} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-40"><Plus className="h-3.5 w-3.5" />Add</button></div></section>
      {Object.entries(template.trendAngles || {}).some(([keyword, angle]) => template.trendKeywords?.includes(keyword) && angle) && <section className="space-y-2 rounded-xl border border-white/10 bg-[#262626] p-4"><p className="text-xs font-semibold text-white/80">Brand response direction</p><div className="space-y-2">{Object.entries(template.trendAngles).filter(([keyword, angle]) => template.trendKeywords?.includes(keyword) && angle).map(([keyword, angle]) => <p key={keyword} className="text-[11px] leading-relaxed text-white/55"><span className="font-semibold text-emerald-200">{keyword}:</span> {angle}</p>)}</div><p className="text-[10px] text-white/35">The scriptwriter receives these as optional creative cues and will keep the template’s brand voice.</p></section>}
      <section className="space-y-3 rounded-xl border border-[#10B981]/20 bg-[#10B981]/5 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold text-emerald-100">Inspiration guiding this draft</p><p className="mt-1 text-[10px] text-white/45">This weighted context is sent to the AI with every new script or image concept.</p></div><button type="button" onClick={onOpenInspiration} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-white/65 hover:bg-white/5">Edit inspirations<ExternalLink className="h-3 w-3" /></button></div>{activeInspirations.length ? <div className="space-y-2">{activeInspirations.map((reference) => <div key={reference.id} className="rounded-lg border border-white/10 bg-[#1F1F1F]/70 p-3"><div className="flex flex-wrap items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#10B981]/10 text-[9px] font-bold text-emerald-200">{reference.order}</span><span className="text-[11px] font-semibold text-white/85">{reference.label}</span><span className="rounded-full bg-white/5 px-2 py-0.5 text-[9px] text-white/55">{reference.priority || (reference.order === 1 ? 'primary' : 'secondary')} priority</span><span className="font-mono text-[9px] text-emerald-200">{reference.influence}% influence</span></div><div className="mt-2 flex flex-wrap gap-1.5">{reference.elements.map((element) => <span key={element} className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] text-white/50">{INSPIRATION_ELEMENT_LABELS[element] || element}</span>)}</div>{reference.notes && <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-white/45">{reference.notes}</p>}</div>)}</div> : <p className="rounded-lg border border-dashed border-white/10 p-3 text-[10px] text-white/40">No active references. Add or enable inspiration in the Inspiration Tracker to guide the AI.</p>}</section>

      <p className="text-[10px] leading-relaxed text-white/35">*Gemini API currently lists free input and output tokens for select models; rate limits and availability may vary by account. Prompts sent to the free tier may be used by Google to improve products. Do not include confidential client data.</p>
    </section>
  );
}
