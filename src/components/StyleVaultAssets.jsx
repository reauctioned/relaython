import React, { useEffect, useState } from 'react';
import { ImagePlus, LoaderCircle, Palette, Trash2, Upload } from 'lucide-react';
import { readImageAsset, storeImageAsset } from '../lib/mediaAssets';
import { loadTemplateBrandInputs } from '../lib/brandAssets';

const MAX_FILE_SIZE = 8 * 1024 * 1024;

async function prepareUpload(file, role) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPG, or WEBP image.');
  if (file.size > MAX_FILE_SIZE) throw new Error('Brand images must be 8 MB or smaller.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not prepare this image in the browser.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const mimeType = role === 'logo' && ['image/png', 'image/webp'].includes(file.type) ? file.type : 'image/jpeg';
  const blob = await new Promise((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Could not prepare this image.')), mimeType, 0.9));
  if (blob.size > 2_000_000) throw new Error('The resized image is still too large. Use a smaller file.');
  return blob;
}

function fileToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = () => reject(new Error('Could not read the reference image.'));
    reader.readAsDataURL(blob);
  });
}

export default function StyleVaultAssets({ template, onUpdate }) {
  const style = template.styleVault || {};
  const [logoUrl, setLogoUrl] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [idea, setIdea] = useState('');
  const [researchContext, setResearchContext] = useState('');
  const [suggestion, setSuggestion] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async (assetId, setter) => {
      if (!assetId) { setter((current) => { if (current) URL.revokeObjectURL(current); return ''; }); return; }
      try {
        const blob = await readImageAsset(assetId);
        if (!cancelled && blob) setter((current) => { if (current) URL.revokeObjectURL(current); return URL.createObjectURL(blob); });
    } catch { if (!cancelled) setter((current) => { if (current) URL.revokeObjectURL(current); return ''; }); }
    };
    load(style.logoAssetId, setLogoUrl);
    load(style.referenceImageAssetId, setReferenceUrl);
    return () => { cancelled = true; };
  }, [template.id, style.logoAssetId, style.referenceImageAssetId]);

  useEffect(() => () => { if (logoUrl) URL.revokeObjectURL(logoUrl); }, [logoUrl]);
  useEffect(() => () => { if (referenceUrl) URL.revokeObjectURL(referenceUrl); }, [referenceUrl]);

  const upload = async (event, role) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    try {
      const blob = await prepareUpload(file, role);
      const assetId = `brand-${role}-${template.id}-${Date.now()}`;
      await storeImageAsset(assetId, blob);
      const nextStyle = { ...style, [role === 'logo' ? 'logoAssetId' : 'referenceImageAssetId']: assetId, [role === 'logo' ? 'logoName' : 'referenceImageName']: file.name.slice(0, 120) };
      onUpdate({ styleVault: nextStyle });
      if (role === 'reference') setSuggestion(null);
    } catch (uploadError) { setError(uploadError.message || 'Could not save this brand image.'); }
  };

  const remove = (role) => {
    const next = { ...style };
    delete next[role === 'logo' ? 'logoAssetId' : 'referenceImageAssetId'];
    delete next[role === 'logo' ? 'logoName' : 'referenceImageName'];
    onUpdate({ styleVault: next });
  };

  const suggestPalette = async () => {
    if (!style.logoAssetId && !style.referenceImageAssetId && !idea.trim()) { setError('Upload a logo or sample image so AI can read the brand, or add a short brand idea.'); return; }
    setBusy(true); setError(''); setSuggestion(null);
    try {
      const reference = style.referenceImageAssetId ? (await loadTemplateBrandInputs({ styleVault: { referenceImageAssetId: style.referenceImageAssetId } }))[0] : null;
      const logo = style.logoAssetId ? (await loadTemplateBrandInputs({ styleVault: { logoAssetId: style.logoAssetId } }))[0] : null;
      const response = await fetch('/api/brand-palette', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idea: idea.trim(), logoImage: logo, referenceImage: reference, researchContext: researchContext.trim() }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not suggest a palette.');
      setSuggestion(result);
    } catch (suggestionError) { setError(suggestionError.message || 'Could not suggest a palette.'); }
    finally { setBusy(false); }
  };

  const applySuggestion = () => {
    if (!suggestion?.palette?.length) return;
    const palette = suggestion.palette;
    onUpdate({ styleVault: {
      ...style,
      colorPalette: palette,
      colorCues: palette.map((color) => `${color.hex} ${color.name}`).join(', '),
      ...(suggestion.visualStyle ? { visualStyle: suggestion.visualStyle } : {}),
      ...(suggestion.brandRead ? { brandRead: suggestion.brandRead } : {}),
      ...(suggestion.audienceFit ? { audienceFit: suggestion.audienceFit } : {}),
    } });
  };

  return <section className="space-y-4 rounded-xl border border-white/10 bg-[#1F1F1F] p-4">
    <div><div className="flex items-center gap-2"><ImagePlus className="h-4 w-4 text-[#10B981]" /><h3 className="text-xs font-semibold text-white/85">Visual brand kit</h3></div><p className="mt-1 text-[10px] leading-relaxed text-white/40">Optional brand assets guide both image and video generation. Files stay in this browser; small copies are sent to Gemini only when you generate or request a palette.</p></div>
    <div className="grid gap-3 sm:grid-cols-2">
      {[["logo", "Brand logo", logoUrl, style.logoName], ["reference", "Sample image", referenceUrl, style.referenceImageName]].map(([role, label, preview, name]) => <div key={role} className="rounded-lg border border-white/10 bg-[#262626] p-3"><div className="flex items-center justify-between gap-2"><span className="text-[11px] font-semibold text-white/70">{label} <span className="font-normal text-white/35">(optional)</span></span>{preview && <button type="button" onClick={() => remove(role)} aria-label={`Remove ${label.toLowerCase()}`} className="rounded-md p-1 text-white/40 hover:bg-white/5 hover:text-rose-200"><Trash2 className="h-3.5 w-3.5" /></button>}</div><div className="mt-2 flex h-24 items-center justify-center overflow-hidden rounded-md border border-dashed border-white/10 bg-[#1F1F1F]">{preview ? <img src={preview} alt={label} className="max-h-full max-w-full object-contain" /> : <span className="text-[10px] text-white/30">No {label.toLowerCase()} uploaded</span>}</div>{name && <p className="mt-1 truncate text-[9px] text-white/35">{name}</p>}<label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-white/65 hover:bg-white/5"><Upload className="h-3 w-3" />{preview ? 'Replace image' : 'Upload image'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => upload(event, role)} className="sr-only" /></label></div>)}
    </div>
    <div className="space-y-2 border-t border-white/5 pt-3"><div className="flex items-center gap-2"><Palette className="h-3.5 w-3.5 text-[#10B981]" /><span className="text-[11px] font-semibold text-white/75">AI brand direction</span></div><p className="text-[10px] leading-relaxed text-white/40">Upload a logo and AI will read its colors, style, and brand cues. Add a sample image or short idea only if you want to guide it.</p><details className="rounded-lg border border-white/10 bg-[#262626] px-3 py-2"><summary className="cursor-pointer text-[10px] font-medium text-white/55">Add optional campaign context for better suggestions</summary><div className="space-y-2 pt-2"><input value={idea} onChange={(event) => setIdea(event.target.value)} maxLength={400} placeholder="What does the brand do? (optional)" aria-label="Optional description of the brand or campaign" className="h-9 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /><input value={researchContext} onChange={(event) => setResearchContext(event.target.value)} maxLength={300} placeholder="Audience or region, if relevant (optional)" aria-label="Optional target audience or region" className="h-9 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-xs text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" /></div></details><button type="button" onClick={suggestPalette} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-[#10B981]/25 bg-[#10B981]/10 px-3 py-2 text-[10px] font-semibold text-emerald-100 hover:bg-[#10B981]/15 disabled:opacity-50">{busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Palette className="h-3.5 w-3.5" />}{busy ? 'Analyzing brand…' : 'Analyze logo & suggest brand kit'}</button></div>
    {!suggestion && style.colorPalette?.length > 0 && <div className="flex flex-wrap gap-3 rounded-lg border border-white/10 bg-[#262626] p-3">{style.colorPalette.map((color) => <div key={color.hex} className="flex items-center gap-2"><span className="h-6 w-6 rounded-md border border-white/15" style={{ backgroundColor: color.hex }} /><span><span className="block text-[10px] text-white/70">{color.name}</span><span className="font-mono text-[9px] text-white/40">{color.hex}</span></span></div>)}</div>}
    {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-2.5 text-[10px] text-rose-200">{error}</p>}
    {suggestion?.palette?.length > 0 && <div className="space-y-3 rounded-lg border border-white/10 bg-[#262626] p-3">{(suggestion.brandRead || suggestion.audienceFit) && <div className="space-y-1 border-b border-white/5 pb-2">{suggestion.brandRead && <p className="text-[10px] leading-relaxed text-white/65"><span className="font-semibold text-white/80">Brand read:</span> {suggestion.brandRead}</p>}{suggestion.audienceFit && <p className="text-[10px] leading-relaxed text-white/50"><span className="font-semibold text-white/65">Audience fit:</span> {suggestion.audienceFit}</p>}</div>}<div className="flex flex-wrap gap-3">{suggestion.palette.map((color) => <div key={color.hex} className="flex min-w-[100px] items-center gap-2"><span className="h-7 w-7 rounded-md border border-white/15" style={{ backgroundColor: color.hex }} /><span><span className="block text-[10px] text-white/75">{color.name}</span><span className="font-mono text-[9px] text-white/40">{color.hex}</span></span></div>)}</div>{suggestion.visualStyle && <p className="text-[10px] leading-relaxed text-white/55">{suggestion.visualStyle}</p>}<button type="button" onClick={applySuggestion} className="rounded-lg bg-[#10B981] px-3 py-2 text-[10px] font-bold text-[#101719] hover:bg-emerald-400">Apply palette and style</button></div>}
  </section>;
}
