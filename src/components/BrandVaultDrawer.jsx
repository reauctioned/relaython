import React from 'react';
import { X, Palette, Type, Ban, ShieldCheck, Copy } from 'lucide-react';
import { BRAND_VAULT_RULES } from '../data/mockData';

export default function BrandVaultDrawer({ isOpen, onClose, onNotify }) {
  if (!isOpen) return null;

  const copyHex = (hex) => {
    navigator.clipboard?.writeText(hex);
    onNotify(`Copied ${hex} to clipboard`, 'info');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md h-full bg-[#0B0F17] border-l border-[#1E293B] p-6 overflow-y-auto flex flex-col justify-between shadow-2xl">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#1E293B]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#224b55]/15 border border-[#224b55]/40 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-[#224b55]" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Technergy Brand Vault</h2>
                <p className="text-[11px] text-slate-400">Active Guardrail Ruleset v2.4</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-[#0F172A] border border-[#1E293B] text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Hex Palette */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Palette className="w-4 h-4 text-[#224b55]" />
              <span>Authorized Hex Palette</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {BRAND_VAULT_RULES.palette.map((color) => (
                <div
                  key={color.hex}
                  onClick={() => copyHex(color.hex)}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] hover:border-[#224b55]/50 cursor-pointer transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-lg border border-white/15 shadow-inner"
                      style={{ backgroundColor: color.hex }}
                    />
                    <div>
                      <p className="text-xs font-semibold text-white">{color.name}</p>
                      <p className="text-[10px] text-slate-400">{color.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-xs text-slate-300 group-hover:text-[#224b55]">
                    <span>{color.hex}</span>
                    <Copy className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Font Rules */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Type className="w-4 h-4 text-[#224b55]" />
              <span>Geometric Typography Rules</span>
            </div>
            <div className="space-y-2">
              {BRAND_VAULT_RULES.typography.map((item) => (
                <div
                  key={item.rule}
                  className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] flex flex-col gap-1"
                >
                  <span className="text-[10px] font-mono uppercase text-[#224b55]">
                    {item.rule}
                  </span>
                  <span className="text-xs text-slate-200">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Forbidden Buzzwords Checklist */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Ban className="w-4 h-4 text-rose-400" />
              <span>Forbidden Buzzwords Filter</span>
            </div>
            <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] space-y-2">
              {BRAND_VAULT_RULES.forbiddenBuzzwords.map((item) => (
                <div
                  key={item.word}
                  className="flex items-center justify-between py-1.5 border-b border-[#1E293B] last:border-none text-xs"
                >
                  <span className="font-mono text-slate-300 line-through decoration-rose-500/70">
                    "{item.word}"
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/10 text-rose-400 border border-rose-500/30">
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-4 mt-6 border-t border-[#1E293B] text-[11px] font-mono text-slate-400 flex items-center justify-between">
          <span>ENFORCED AT DISPATCH</span>
          <span className="text-[#224b55]">100% STRICT</span>
        </div>
      </div>
    </div>
  );
}
