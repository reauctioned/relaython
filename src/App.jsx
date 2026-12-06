import React, { useEffect, useState } from 'react';
import {
  Menu,
  Plus,
  ExternalLink,
  Users,
  LayoutGrid,
  Grid2X2,
  ChevronDown,
  Home,
  Layers,
  ShieldCheck,
  ArrowLeft,
  X,
  Copy,
  Check,
  Sparkles,
  Radar,
  Bot,
  Film,
  KeyRound,
  Settings,
} from 'lucide-react';

const TONES = [
  'Corporate Authoritative',
  'Quirky & Witty',
  'Gen Z Tech',
  'Pragmatic Data',
];

const TEMPLATE_STORAGE_KEY = 'technergy.templates.v1';

const DEFAULT_TEMPLATES = [
  {
    id: '1579163256004673618',
    code: 'T1',
    title: 'Example Template',
    description: 'Default brand-safe campaign template ready for trend blending and multi-channel dispatch.',
    tags: 'martech, growth, brand-safe',
    tone: 'Pragmatic Data',
    creditCap: 120,
    createdAt: 1,
  },
];

function loadTemplates() {
  try {
    const savedTemplates = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
    if (!savedTemplates) return DEFAULT_TEMPLATES;

    const parsedTemplates = JSON.parse(savedTemplates);
    return Array.isArray(parsedTemplates) ? parsedTemplates : DEFAULT_TEMPLATES;
  } catch {
    return DEFAULT_TEMPLATES;
  }
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeNav, setActiveNav] = useState('templates');
  const [viewSize, setViewSize] = useState('small');
  const [sortBy, setSortBy] = useState('date');

  const [templates, setTemplates] = useState(loadTemplates);

  useEffect(() => {
    try {
      window.localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(templates));
    } catch (error) {
      console.error('Unable to save campaign templates locally.', error);
    }
  }, [templates]);

  // Selected template for the Workspace view (null = list view)
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [workspaceTab, setWorkspaceTab] = useState('general');

  // Create Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId) || null;

  const handleOpenCreate = () => {
    setNewName('');
    setAgreedTerms(false);
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!newName.trim() || !agreedTerms) return;
    const nextNum = templates.reduce((max, template) => {
      const codeNumber = Number(template.code?.replace(/^T/, '')) || 0;
      return Math.max(max, codeNumber);
    }, 0) + 1;
    const newId = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    const created = {
      id: newId,
      code: `T${nextNum}`,
      title: newName.trim(),
      description: '',
      tags: '',
      tone: 'Corporate Authoritative',
      creditCap: 100,
      createdAt: Date.now(),
    };
    setTemplates((prev) => [...prev, created]);
    setIsCreateOpen(false);
    setSelectedTemplateId(newId);
    setWorkspaceTab('general');
  };

  const updateSelectedTemplate = (updates) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === selectedTemplateId ? { ...t, ...updates } : t))
    );
  };

  const handleCopyId = (id) => {
    navigator.clipboard?.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const navigateTo = (page) => {
    setActiveNav(page);
    setSelectedTemplateId(null);
    setWorkspaceTab('general');
  };

  const sortedTemplates = [...templates].sort((a, b) => {
    if (sortBy === 'name') return a.title.localeCompare(b.title);
    return a.createdAt - b.createdAt;
  });

  return (
    <div className="min-h-screen bg-[#1F1F1F] text-[#FCFDFB] flex flex-col">
      {/* Top Bar */}
      <header className="h-14 border-b border-white/10 bg-[#1F1F1F] px-4 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen((s) => !s)}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Toggle sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-7 h-7 rounded-lg bg-[#FCFDFB] text-[#101719] flex items-center justify-center font-extrabold text-xs">
              T
            </div>
            <span className="text-xs font-bold tracking-wider uppercase text-[#FCFDFB]">
              Technergy Portal
            </span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-xs font-medium text-[#FCFDFB] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create</span>
          </button>

          <a
            href="https://technergy.com.np/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white/70 hover:text-white transition-colors"
          >
            <span>Docs</span>
            <ExternalLink className="w-3 h-3" />
          </a>

          <button className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white/70 hover:text-white transition-colors">
            <Users className="w-3.5 h-3.5" />
            <span>Teams</span>
          </button>

          <div className="w-7 h-7 rounded-full bg-[#224b55] text-[#101719] flex items-center justify-center font-bold text-xs">
            TG
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 flex">
        {/* Left Sidebar */}
        {sidebarOpen && (
          <aside className="w-60 shrink-0 border-r border-white/10 p-3 space-y-2 hidden md:block">
            {!selectedTemplate ? (
              <div className="space-y-1">
                {[
                  { id: 'home', label: 'Home', icon: Home },
                  { id: 'templates', label: 'Templates', icon: Layers },
                  { id: 'vault', label: 'Style Vault', icon: ShieldCheck },
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        navigateTo(item.id);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-white/10 text-[#FCFDFB]'
                          : 'text-white/60 hover:text-[#FCFDFB] hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                <button
                  onClick={() => setSelectedTemplateId(null)}
                  className="flex items-center gap-2 px-2 py-1 text-xs text-white/65 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Templates</span>
                </button>

                {/* Template Switcher Pill */}
                <div className="relative">
                  <select
                    value={selectedTemplate.id}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    className="w-full appearance-none bg-[#2A2A2A] border border-white/10 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#FCFDFB] focus:outline-none focus:border-[#224b55]"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} • {t.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-white/60 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Workspace Navigation */}
                <div className="space-y-1">
                  {[
                    { id: 'general', label: 'General Information', icon: Settings },
                    { id: 'trends', label: 'Trend Radar', icon: Radar },
                    { id: 'modes', label: 'Operational Mode', icon: Bot },
                    { id: 'preview', label: 'Media Preview', icon: Film },
                    { id: 'oauth', label: 'Social OAuth', icon: KeyRound },
                    { id: 'vault', label: 'Style Vault', icon: ShieldCheck },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isActive = workspaceTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setWorkspaceTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-white/10 text-[#FCFDFB]'
                            : 'text-white/60 hover:text-[#FCFDFB] hover:bg-white/5'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Main Content */}
        {!selectedTemplate ? (
          activeNav === 'home' ? (
          <main className="flex-1 px-6 sm:px-10 py-8 max-w-6xl space-y-8">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#224b55]">Technergy Engine</p>
              <h1 className="text-3xl font-bold tracking-tight">Campaign workspace</h1>
              <p className="max-w-2xl text-sm text-white/60">Create and organize brand guided campaigns. Your saved templates are stored in this browser.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <button onClick={() => navigateTo('templates')} className="rounded-xl border border-white/10 bg-white/[0.04] p-5 text-left hover:border-[#224b55]/50 transition-colors">
                <Layers className="mb-4 h-5 w-5 text-[#224b55]" />
                <span className="block text-2xl font-bold">{templates.length}</span>
                <span className="text-xs text-white/60">Saved templates</span>
                <span className="mt-4 block text-xs font-semibold text-[#ffd34d]">Browse templates →</span>
              </button>
              <button onClick={handleOpenCreate} className="rounded-xl border border-white/10 bg-white/[0.04] p-5 text-left hover:border-[#224b55]/50 transition-colors">
                <Plus className="mb-4 h-5 w-5 text-[#224b55]" />
                <span className="block text-lg font-bold">Start a campaign</span>
                <span className="text-xs text-white/60">Create a template for a new campaign.</span>
              </button>
              <button onClick={() => navigateTo('templates')} className="rounded-xl border border-white/10 bg-white/[0.04] p-5 text-left hover:border-[#224b55]/50 transition-colors">
                <ShieldCheck className="mb-4 h-5 w-5 text-[#224b55]" />
                <span className="block text-lg font-bold">Template style vaults</span>
                <span className="text-xs text-white/60">Each template keeps its own creative direction.</span>
              </button>
            </div>
            <section className="space-y-3">
              <h2 className="text-sm font-semibold">Recently saved</h2>
              {templates.length ? (
                <div className="divide-y divide-white/10 rounded-xl border border-white/10">
                  {[...templates].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5).map((template) => (
                    <button key={template.id} onClick={() => { setActiveNav('templates'); setSelectedTemplateId(template.id); setWorkspaceTab('general'); }} className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-white/[0.04]">
                      <span className="min-w-0"><span className="block truncate text-sm font-medium">{template.title}</span><span className="text-xs text-white/50">{template.code} · {template.tone}</span></span>
                      <span className="text-xs text-[#224b55]">Open →</span>
                    </button>
                  ))}
                </div>
              ) : <p className="rounded-xl border border-dashed border-white/15 p-6 text-sm text-white/50">No templates yet. Create your first campaign template to get started.</p>}
            </section>
          </main>
          ) : (
          <main className="flex-1 px-6 sm:px-10 py-8 max-w-6xl space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-bold tracking-tight text-[#FCFDFB]">
                  Templates
                </h1>
                <p className="text-xs text-white/65">
                  Build and dispatch brand-safe <span className="text-[#224b55]">media templates</span> for your Technergy growth engine.
                </p>
              </div>

              <button
                onClick={handleOpenCreate}
                className="px-4 py-2 rounded-lg bg-[#224b55] hover:bg-[#2d626e] text-[#101719] text-xs font-bold transition-colors shadow-sm"
              >
                New Template
              </button>
            </div>

            {/* Sort & View Toggle Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="text-white/60">Sort By:</span>
                <div className="relative">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="appearance-none bg-[#2A2A2A] border border-white/10 rounded-md pl-3 pr-8 py-1.5 text-xs text-[#FCFDFB] focus:outline-none focus:border-[#224b55]"
                  >
                    <option value="date">Date Created</option>
                    <option value="name">Name</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-white/60 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="flex items-center gap-1 bg-[#2A2A2A] p-1 rounded-md border border-white/10 text-xs">
                <button
                  onClick={() => setViewSize('small')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors ${
                    viewSize === 'small'
                      ? 'bg-[#FCFDFB] text-[#101719] font-semibold'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  <Grid2X2 className="w-3.5 h-3.5" />
                  <span>Small</span>
                </button>
                <button
                  onClick={() => setViewSize('large')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors ${
                    viewSize === 'large'
                      ? 'bg-[#FCFDFB] text-[#101719] font-semibold'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Large</span>
                </button>
              </div>
            </div>

            {/* My Templates Grid */}
            <div className="space-y-3 pt-2">
              <h2 className="text-xs font-semibold text-white/80">My Templates</h2>

              <div className="flex flex-wrap gap-4">
                {sortedTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    onClick={() => {
                      setSelectedTemplateId(tpl.id);
                      setWorkspaceTab('general');
                    }}
                    className={`rounded-xl bg-[#FCFDFB] text-[#101719] p-3 flex flex-col items-center justify-between shadow-lg border border-black/5 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer ${
                      viewSize === 'small' ? 'w-36 h-40' : 'w-48 h-52'
                    }`}
                  >
                    <div
                      className={`w-full rounded-lg bg-[#101719]/5 flex items-center justify-center font-bold text-[#101719] ${
                        viewSize === 'small' ? 'h-24 text-sm' : 'h-32 text-base'
                      }`}
                    >
                      {tpl.code}
                    </div>
                    <span className="text-xs font-semibold text-[#101719] truncate w-full text-center pt-2">
                      {tpl.title}
                    </span>
                  </div>
                ))}

                {/* + Add Template Card */}
                <div
                  onClick={handleOpenCreate}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleOpenCreate();
                  }}
                  className={`rounded-xl bg-[#FCFDFB] text-[#101719] p-3 flex flex-col items-center justify-center gap-2 shadow-lg border-2 border-dashed border-[#101719]/20 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#224b55] cursor-pointer select-none ${
                    viewSize === 'small' ? 'w-36 h-40' : 'w-48 h-52'
                  }`}
                >
                  <Plus className="w-6 h-6 text-[#101719]" />
                  <span className="text-xs font-semibold text-[#101719]">Add Template</span>
                </div>
              </div>
            </div>
          </main>
          )
        ) : (
          /* Template Workspace View (Image 2 style) */
          <main className="flex-1 px-6 sm:px-10 py-8 max-w-5xl space-y-6">
            {workspaceTab === 'general' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row gap-8 items-start">
                  {/* App / Template Icon */}
                  <div className="space-y-2 shrink-0">
                    <span className="text-xs font-semibold text-white/80 block">
                      Template Icon
                    </span>
                    <div className="w-32 h-32 rounded-xl bg-[#FCFDFB] text-[#101719] border-2 border-dashed border-white/20 flex items-center justify-center text-2xl font-bold shadow-lg">
                      {selectedTemplate.code}
                    </div>
                    <p className="text-[10px] text-white/45 leading-relaxed">
                      Aspect Ratio: 1:1
                      <br />
                      Brand-Safe Watermark Ready
                    </p>
                  </div>

                  {/* General Information Fields */}
                  <div className="flex-1 w-full space-y-5">
                    <div>
                      <label className="text-xs font-semibold text-white/80 block mb-1.5">
                        Name
                      </label>
                      <input
                        type="text"
                        value={selectedTemplate.title}
                        onChange={(e) => updateSelectedTemplate({ title: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] focus:outline-none focus:border-[#224b55]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-white/80 block mb-1">
                        Description (maximum 400 characters)
                      </label>
                      <p className="text-[11px] text-white/50 mb-2">
                        Your description guides the Technergy media harness when blending trends.
                      </p>
                      <textarea
                        rows={4}
                        maxLength={400}
                        value={selectedTemplate.description}
                        onChange={(e) =>
                          updateSelectedTemplate({ description: e.target.value })
                        }
                        placeholder="Describe the campaign goal, audience, and visual style..."
                        className="w-full p-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] focus:outline-none focus:border-[#224b55]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-white/80 block mb-1">
                        Tags (maximum 5)
                      </label>
                      <input
                        type="text"
                        value={selectedTemplate.tags}
                        onChange={(e) => updateSelectedTemplate({ tags: e.target.value })}
                        placeholder="martech, saas, ai-agents"
                        className="w-full h-10 px-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] focus:outline-none focus:border-[#224b55]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-white/80 block mb-1.5">
                          Default Tone Matrix
                        </label>
                        <select
                          value={selectedTemplate.tone}
                          onChange={(e) => updateSelectedTemplate({ tone: e.target.value })}
                          className="w-full h-10 px-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] focus:outline-none focus:border-[#224b55]"
                        >
                          {TONES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-white/80 block mb-1.5">
                          Video Credit Cap
                        </label>
                        <input
                          type="number"
                          min={10}
                          max={500}
                          value={selectedTemplate.creditCap}
                          onChange={(e) =>
                            updateSelectedTemplate({ creditCap: Number(e.target.value) })
                          }
                          className="w-full h-10 px-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] font-mono focus:outline-none focus:border-[#224b55]"
                        />
                      </div>
                    </div>

                    <div className="pt-2 space-y-2">
                      <span className="text-xs font-semibold text-white/80 block">
                        Template ID
                      </span>
                      <p className="text-xs font-mono text-white/70">{selectedTemplate.id}</p>
                      <button
                        onClick={() => handleCopyId(selectedTemplate.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#224b55] hover:bg-[#2d626e] text-[#101719] text-xs font-bold transition-colors"
                      >
                        {copiedId ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {workspaceTab === 'vault' && (
              <section className="space-y-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">{selectedTemplate.code} · {selectedTemplate.title}</p>
                  <h2 className="mt-1 text-2xl font-bold">Style Vault</h2>
                  <p className="mt-2 max-w-2xl text-sm text-white/60">Teach this template how its content should look and sound. These notes are saved with this template and kept separate from your other campaigns.</p>
                </div>
                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-5">
                    <h3 className="text-sm font-semibold">Voice and writing</h3>
                    <label className="block text-xs text-white/70">Voice description
                      <textarea rows={3} value={selectedTemplate.styleVault?.voice || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, voice: e.target.value } })} placeholder="E.g. clear, curious, confident; explain technical ideas in plain language." className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#224b55] focus:outline-none" />
                    </label>
                    <label className="block text-xs text-white/70">Words or phrases to use <span className="text-white/40">(one per line)</span>
                      <textarea rows={3} value={selectedTemplate.styleVault?.preferredPhrases || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, preferredPhrases: e.target.value } })} placeholder={'e.g. built for growth\nfrom idea to launch'} className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#224b55] focus:outline-none" />
                    </label>
                    <label className="block text-xs text-white/70">Words or styles to avoid <span className="text-white/40">(one per line)</span>
                      <textarea rows={3} value={selectedTemplate.styleVault?.avoidList || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, avoidList: e.target.value } })} placeholder={'e.g. guaranteed results\nexcessive hype'} className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#224b55] focus:outline-none" />
                    </label>
                  </div>
                  <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-5">
                    <h3 className="text-sm font-semibold">Visual direction</h3>
                    <label className="block text-xs text-white/70">Visual style notes
                      <textarea rows={4} value={selectedTemplate.styleVault?.visualStyle || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, visualStyle: e.target.value } })} placeholder="Describe the composition, pacing, lighting, typography, and overall feel." className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#224b55] focus:outline-none" />
                    </label>
                    <label className="block text-xs text-white/70">Reference links <span className="text-white/40">(one URL per line)</span>
                      <textarea rows={3} value={selectedTemplate.styleVault?.referenceLinks || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, referenceLinks: e.target.value } })} placeholder={'https://example.com/post-you-like'} className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#224b55] focus:outline-none" />
                    </label>
                    <label className="block text-xs text-white/70">Color cues <span className="text-white/40">(names or hex codes)</span>
                      <input type="text" value={selectedTemplate.styleVault?.colorCues || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, colorCues: e.target.value } })} placeholder="#224b55, charcoal, warm white" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white placeholder:text-white/30 focus:border-[#224b55] focus:outline-none" />
                    </label>
                  </div>
                </div>
                <p className="text-xs text-white/40">Saved automatically in this browser with this template. These notes guide future generation; provider integration comes later.</p>
              </section>
            )}

            {workspaceTab !== 'general' && workspaceTab !== 'vault' && (
              <div className="rounded-xl bg-[#FCFDFB] text-[#101719] p-8 shadow-lg space-y-2">
                <div className="flex items-center gap-2 text-xs font-mono uppercase text-[#224b55] font-bold">
                  <Sparkles className="w-4 h-4" />
                  <span>Module Ready</span>
                </div>
                <h2 className="text-lg font-bold capitalize">{workspaceTab}</h2>
                <p className="text-xs text-[#101719]/75">
                  Configure this module next for <span className="font-semibold">{selectedTemplate.title}</span>.
                </p>
              </div>
            )}
          </main>
        )}
      </div>

      {/* Create Template Modal (Image 1 style) */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-md rounded-xl bg-[#262626] border border-white/10 p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FCFDFB]">
                Create a new template
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="text-white/50 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#FCFDFB] block">
                Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Weekly Tech News Digest"
                className="w-full h-10 px-3 rounded-lg bg-[#1F1F1F] border border-white/15 text-sm text-[#FCFDFB] focus:outline-none focus:border-[#224b55]"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-white/75 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#1F1F1F] accent-[#224b55]"
              />
              <span>
                By clicking Create, you agree to the Technergy{' '}
                <span className="text-[#224b55]">Brand-Safe Media Terms</span> and{' '}
                <span className="text-[#224b55]">Harness Policy</span>.
              </span>
            </label>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="h-10 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#FCFDFB] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newName.trim() || !agreedTerms}
                className="h-10 rounded-lg bg-[#224b55] hover:bg-[#2d626e] disabled:opacity-40 disabled:pointer-events-none text-xs font-bold text-[#101719] transition-colors"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
