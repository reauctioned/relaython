import React from 'react';
import { BadgeCheck, Eye } from 'lucide-react';

export default function BrandConsistencyReview({ template, assetId, mediaLabel, onUpdate }) {
  const style = template.styleVault || {};
  const checks = [
    { id: 'style', label: 'The look and colors feel consistent with the saved brand direction.' },
    ...(style.logoAssetId ? [{ id: 'logo', label: 'The logo is clear, intact, and placed appropriately.' }] : []),
    { id: 'audience', label: 'The content feels suitable for the intended audience.' },
  ];
  const savedReview = template.brandReviews?.[assetId] || {};
  const checked = savedReview.checked || {};
  const updateCheck = (id, value) => onUpdate({ brandReviews: {
    ...(template.brandReviews || {}),
    [assetId]: { ...savedReview, checked: { ...checked, [id]: value }, updatedAt: new Date().toISOString() },
  } });
  const complete = checks.every((item) => checked[item.id]);

  return <section className="space-y-3 rounded-xl border border-white/10 bg-[#1F1F1F] p-4" aria-label="Optional brand consistency review">
    <div className="flex items-start gap-2.5">
      {complete ? <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /> : <Eye className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />}
      <div><h3 className="text-xs font-semibold text-white/85">Optional brand check <span className="ml-1 font-normal text-white/35">· advisory only</span></h3><p className="mt-1 text-[10px] leading-relaxed text-white/45">Take a quick look at this {mediaLabel} against the saved Style Vault. This review never blocks approval or publishing.</p></div>
    </div>
    <div className="space-y-2">{checks.map((item) => <label key={item.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-[10px] leading-relaxed text-white/65 hover:bg-white/[0.04]"><input type="checkbox" checked={Boolean(checked[item.id])} onChange={(event) => updateCheck(item.id, event.target.checked)} className="mt-0.5 accent-[#10B981]" /><span>{item.label}</span></label>)}</div>
    {(style.colorPalette?.length > 0 || style.visualStyle || style.brandRead) && <div className="flex flex-wrap items-center gap-2 border-t border-white/5 pt-2">{(style.colorPalette || []).slice(0, 5).map((color) => <span key={color.hex} title={`${color.name} ${color.hex}`} className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: color.hex }} />)}{style.visualStyle && <span className="max-w-full truncate text-[9px] text-white/40">{style.visualStyle}</span>}</div>}
  </section>;
}
