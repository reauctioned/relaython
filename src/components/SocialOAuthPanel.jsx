import React, { useState } from 'react';
import {
  KeyRound,
  ShieldCheck,
  Link2,
  Unlink,
  X,
  Lock,
  CheckCircle2,
} from 'lucide-react';

export default function SocialOAuthPanel({ accounts, onToggleConnection }) {
  const [modalAccount, setModalAccount] = useState(null);
  const [handleInput, setHandleInput] = useState('');

  const openConnectModal = (account) => {
    setModalAccount(account);
    setHandleInput(account.handle);
  };

  const handleConfirmOAuth = (e) => {
    e.preventDefault();
    if (!modalAccount) return;
    onToggleConnection(modalAccount.id, true, handleInput.trim() || modalAccount.handle);
    setModalAccount(null);
  };

  return (
    <section id="section-05" className="space-y-4">
      {/* Numbered Section Anchor */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
            05
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              Social OAuth Connect Panel
            </h2>
            <p className="text-xs text-slate-400">
              Scoped OAuth 2.0 dispatch tokens for Meta, LinkedIn, X, and YouTube Shorts.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {accounts.map((acc) => (
          <div
            key={acc.id}
            className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{acc.provider}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono border flex items-center gap-1 ${
                    acc.connected
                      ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      acc.connected ? 'bg-[#10B981] animate-pulse' : 'bg-slate-500'
                    }`}
                  />
                  {acc.connected ? 'ACTIVE TOKEN' : 'DISCONNECTED'}
                </span>
              </div>

              <div>
                <p className="text-xs text-slate-300 font-medium">{acc.channels}</p>
                <p className="text-[11px] font-mono text-slate-400 mt-1">{acc.handle}</p>
              </div>

              <div className="flex flex-wrap gap-1">
                {acc.scopes.map((scope) => (
                  <span
                    key={scope}
                    className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#0B0F17] border border-[#1E293B] text-slate-400"
                  >
                    {scope}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#1E293B] flex items-center justify-between">
              <span className="text-[10px] font-mono text-slate-400">{acc.tokenExpiry}</span>
              {acc.connected ? (
                <button
                  onClick={() => onToggleConnection(acc.id, false)}
                  className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-rose-400 transition-colors"
                >
                  <Unlink className="w-3 h-3" />
                  <span>Revoke</span>
                </button>
              ) : (
                <button
                  onClick={() => openConnectModal(acc)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#10B981] hover:bg-emerald-400 text-[#0B0F17] text-[11px] font-bold transition-colors"
                >
                  <Link2 className="w-3 h-3" />
                  <span>Connect</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Mock OAuth Login Connection Modal */}
      {modalAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmOAuth}
            className="glass-panel w-full max-w-md rounded-2xl p-6 space-y-5 shadow-2xl border border-[#1E293B]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#10B981]" />
                <h3 className="text-sm font-bold text-white">
                  Authorize {modalAccount.provider}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalAccount(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-[#0B0F17] border border-[#1E293B] space-y-1.5">
                <span className="text-[10px] font-mono text-[#10B981] uppercase flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Requested OAuth 2.0 Scopes
                </span>
                {modalAccount.scopes.map((sc) => (
                  <div key={sc} className="flex items-center gap-1.5 text-slate-300 font-mono text-[11px]">
                    <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
                    <span>{sc}</span>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Account Handle / Channel ID
                </label>
                <input
                  type="text"
                  required
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-[#0B0F17] border border-[#1E293B] text-white font-mono focus:border-[#10B981] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]">
              <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                PKCE Token Flow
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalAccount(null)}
                  className="px-3 py-1.5 rounded-xl border border-[#1E293B] text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0B0F17] text-xs font-bold"
                >
                  Grant Access
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
