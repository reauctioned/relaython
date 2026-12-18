import React, { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Plus,
  ExternalLink,
  Users,
  Hand,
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
  ScrollText,
  BarChart3,
  ImagePlus,
  MessageCircleReply,
  Pencil,
  Upload,
  ZoomIn,
  ZoomOut,
  UserPlus,
  Trash2,
  Shield,
  Search,
  Clock3,
  CalendarDays,
  CircleHelp,
} from 'lucide-react';
import IdeaBoard from './components/IdeaBoard';
import VideoWorkspace from './components/VideoWorkspace';
import ImageWorkspace from './components/ImageWorkspace';
import PostReplyWorkspace from './components/PostReplyWorkspace';
import AIProviders from './components/AIProviders';
import CampaignMediaReview from './components/CampaignMediaReview';
import CampaignActivityLog from './components/CampaignActivityLog';
import ContentCalendar from './components/ContentCalendar';
import MetaConnections from './components/MetaConnections';
import TrendRadar from './components/TrendRadar';
import InspirationTracker from './components/InspirationTracker';
import OperationalModes from './components/OperationalModes';
import InsightsDashboard from './components/InsightsDashboard';
import StyleVaultAssets from './components/StyleVaultAssets';
import OnboardingGuide, { TOUR_STEPS } from './components/OnboardingGuide';
import { processScheduledCampaign, processScheduledReplies } from './lib/scheduledAutomation';
import { cloneTemplateMediaAssets, deleteTemplateMediaAssets } from './lib/mediaAssets';

const TONES = [
  'Corporate Authoritative',
  'Quirky & Witty',
  'Gen Z Tech',
  'Pragmatic Data',
];

const TEMPLATE_STORAGE_KEY = 'technergy.templates.v1';
const TEAM_STORAGE_KEY = 'technergy.team.v1';
const TEMPLATE_GROUPS_STORAGE_KEY = 'technergy.template-groups.v1';
const ONBOARDING_STORAGE_KEY = 'technergy.onboarding.v1';
const ACCESS_LEVELS = ['Viewer', 'Editor', 'Manager'];
const GROUP_COLORS = [
  { id: 'emerald', label: 'Emerald', value: '#10B981' },
  { id: 'cyan', label: 'Cyan', value: '#38BDF8' },
  { id: 'violet', label: 'Violet', value: '#A78BFA' },
  { id: 'rose', label: 'Rose', value: '#FB7185' },
  { id: 'amber', label: 'Amber', value: '#FBBF24' },
  { id: 'blue', label: 'Blue', value: '#60A5FA' },
];

function loadTeam() {
  try {
    const stored = window.localStorage.getItem(TEAM_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function loadTemplateGroups() {
  try {
    const stored = window.localStorage.getItem(TEMPLATE_GROUPS_STORAGE_KEY);
    const groups = stored ? JSON.parse(stored) : [];
    return Array.isArray(groups) ? groups.filter((group) => group && typeof group.name === 'string' && Array.isArray(group.templateIds)) : [];
  } catch {
    return [];
  }
}

function loadOnboardingState() {
  try {
    const saved = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    return { open: saved !== 'complete', stage: saved === 'connect' ? 'connect' : 'welcome', tourStep: 0 };
  } catch {
    return { open: true, stage: 'welcome', tourStep: 0 };
  }
}

function remapAssetReferences(value, mapping) {
  if (typeof value === 'string') return mapping[value] || value;
  if (Array.isArray(value)) return value.map((item) => remapAssetReferences(item, mapping));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, remapAssetReferences(item, mapping)]));
  return value;
}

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
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia('(min-width: 768px)').matches);
  const [activeNav, setActiveNav] = useState('templates');
  const [viewSize, setViewSize] = useState('small');
  const [sortBy, setSortBy] = useState('date');
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');
  const [templateSearchExpanded, setTemplateSearchExpanded] = useState(false);
  const templateSearchInputRef = useRef(null);

  const [templates, setTemplates] = useState(loadTemplates);
  const [onboarding, setOnboarding] = useState(loadOnboardingState);
  const [templateGroups, setTemplateGroups] = useState(loadTemplateGroups);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState(GROUP_COLORS[0].id);
  const [groupTemplateIds, setGroupTemplateIds] = useState([]);
  const [templateContextMenu, setTemplateContextMenu] = useState(null);
  const [deleteTemplateTargetId, setDeleteTemplateTargetId] = useState(null);
  const [deleteTemplateNameInput, setDeleteTemplateNameInput] = useState('');
  const [copyingTemplate, setCopyingTemplate] = useState(false);
  const [templateCopyError, setTemplateCopyError] = useState('');
  const templateMenuRef = useRef(null);
  const [automationRuns, setAutomationRuns] = useState({});
  const automationTemplatesRef = useRef(templates);
  const automationLocksRef = useRef(new Set());
  automationTemplatesRef.current = templates;
  const [providerStatus, setProviderStatus] = useState([]);
  const [team, setTeam] = useState(loadTeam);
  const [teamEmail, setTeamEmail] = useState('');
  const [teamRole, setTeamRole] = useState('Editor');
  const [teamTemplateAccess, setTeamTemplateAccess] = useState([]);
  const [coverDraft, setCoverDraft] = useState(null);
  const [coverZoom, setCoverZoom] = useState(1);
  const [coverPosition, setCoverPosition] = useState({ x: 50, y: 50 });
  const [coverError, setCoverError] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(templates));
    } catch (error) {
      console.error('Unable to save campaign templates locally.', error);
    }
  }, [templates]);

  useEffect(() => {
    try { window.localStorage.setItem(TEMPLATE_GROUPS_STORAGE_KEY, JSON.stringify(templateGroups)); }
    catch (error) { console.error('Unable to save template groups locally.', error); }
  }, [templateGroups]);

  useEffect(() => {
    if (!templateContextMenu) return undefined;
    const frame = window.requestAnimationFrame(() => templateMenuRef.current?.focus());
    const closeOnEscape = (event) => { if (event.key === 'Escape') setTemplateContextMenu(null); };
    window.addEventListener('keydown', closeOnEscape);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('keydown', closeOnEscape); };
  }, [templateContextMenu]);

  useEffect(() => {
    let stopped = false;
    const runScheduledCampaigns = async () => {
      if (stopped) return;
      for (const template of automationTemplatesRef.current) {
        const hasDueReplies = template.engagementQueue?.some((item) => item.status === 'scheduled' && new Date(item.scheduledAt).getTime() <= Date.now());
        if ((!template.automationSchedule?.enabled && !hasDueReplies) || automationLocksRef.current.has(template.id)) continue;
        automationLocksRef.current.add(template.id);
        try {
          if (template.automationSchedule?.enabled) {
            const schedule = template.automationSchedule;
            const slot = new Date(schedule.nextRunAt).getTime();
            const now = Date.now();
            const mode = template.automationMode || 'manual';
            const pending = template.pendingScheduledPost;
            const preparingAutomation = ['hybrid', 'ai'].includes(mode) && pending?.scheduledFor !== schedule.nextRunAt && now >= slot - Math.max(2, Number(schedule.prepLeadHours) || 24) * 60 * 60 * 1000;
            const publishingApproved = mode === 'hybrid' && pending?.scheduledFor === schedule.nextRunAt && pending.status === 'awaiting-approval' && template.publishReview?.status === 'approved' && now >= slot;
            const publishingAi = mode === 'ai' && pending?.scheduledFor === schedule.nextRunAt && pending.status === 'ready-to-publish' && now >= slot;
            if ((mode === 'manual' && now >= slot) || preparingAutomation || publishingApproved || publishingAi) {
              setAutomationRuns((current) => ({ ...current, [template.id]: { phase: mode === 'manual' || publishingApproved || publishingAi ? 'publishing' : 'trends', startedAt: new Date().toISOString() } }));
            }
          }
          const campaignUpdates = template.automationSchedule?.enabled ? await processScheduledCampaign(template, (progress) => setAutomationRuns((current) => ({ ...current, [template.id]: progress }))) : null;
          const replyUpdates = await processScheduledReplies(template);
          const updates = { ...(campaignUpdates || {}), ...(replyUpdates || {}) };
          if (updates && !stopped) setTemplates((current) => current.map((item) => item.id === template.id ? { ...item, ...updates } : item));
        } catch (error) {
          console.error(`Scheduled campaign ${template.code} could not run.`, error);
        } finally {
          setAutomationRuns((current) => { const next = { ...current }; delete next[template.id]; return next; });
          automationLocksRef.current.delete(template.id);
        }
      }
    };
    const interval = window.setInterval(runScheduledCampaigns, 30_000);
    runScheduledCampaigns();
    return () => { stopped = true; window.clearInterval(interval); };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(team));
    } catch (error) {
      console.error('Unable to save team members locally.', error);
    }
  }, [team]);

  useEffect(() => {
    const loadProviderStatus = () => fetch('/api/providers', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((data) => { if (data?.providers) setProviderStatus(data.providers); }).catch(() => {});
    loadProviderStatus();
    const handleNavigation = (event) => navigateTo(event.detail);
    const handleProviderStatus = (event) => setProviderStatus(event.detail || []);
    window.addEventListener('technergy:navigate', handleNavigation);
    window.addEventListener('technergy:provider-status', handleProviderStatus);
    return () => { window.removeEventListener('technergy:navigate', handleNavigation); window.removeEventListener('technergy:provider-status', handleProviderStatus); };
  }, []);

  // Selected template for the Workspace view (null = list view)
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [workspaceTab, setWorkspaceTab] = useState('general');

  // Create Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createStep, setCreateStep] = useState(0);
  const [deleteTemplateOpen, setDeleteTemplateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMode, setNewMode] = useState('manual');
  const [newBrandUrl, setNewBrandUrl] = useState('');
  const [newReferenceUrls, setNewReferenceUrls] = useState('');
  const [newPostsPerWeek, setNewPostsPerWeek] = useState(3);
  const [newPostingTime, setNewPostingTime] = useState('10:00');
  const [newMediaType, setNewMediaType] = useState('video');
  const [createTemplateError, setCreateTemplateError] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId) || null;
  const deleteTemplateTarget = templates.find((template) => template.id === deleteTemplateTargetId) || selectedTemplate;

  const handleOpenCreate = () => {
    setNewName('');
    setCreateStep(0);
    setNewMode('manual');
    setNewBrandUrl('');
    setNewReferenceUrls('');
    setNewPostsPerWeek(3);
    setNewPostingTime('10:00');
    setNewMediaType('video');
    setCreateTemplateError('');
    setAgreedTerms(false);
    setIsCreateOpen(true);
  };

  const createTemplate = (skipSetup = false) => {
    if (!newName.trim() || !agreedTerms) return;
    const referenceInput = skipSetup ? '' : newReferenceUrls;
    const inspirationReferences = referenceInput.split(/\r?\n/).map((value) => value.trim()).filter(Boolean).map((value, index) => {
      let parsed;
      try { parsed = new URL(value); } catch { return null; }
      if (!['http:', 'https:'].includes(parsed.protocol)) return null;
      return { id: `inspiration-${Date.now()}-${index}`, url: parsed.href, label: parsed.hostname.replace(/^www\./, ''), notes: '', priority: index ? 'secondary' : 'primary', influence: index ? 50 : 100, elements: ['visual-style'], included: true, addedAt: new Date().toISOString() };
    }).filter(Boolean).slice(0, 50);
    if (referenceInput.split(/\r?\n/).map((value) => value.trim()).filter(Boolean).length !== inspirationReferences.length) {
      setCreateTemplateError('Check the reference links. Use a full http or https URL on each line.');
      return;
    }
    setCreateTemplateError('');
    let brandUrl = '';
    try { const parsed = new URL(skipSetup ? '' : newBrandUrl.trim()); if (['http:', 'https:'].includes(parsed.protocol)) brandUrl = parsed.href; } catch { /* optional field */ }
    const localTime = skipSetup ? '10:00' : (newPostingTime || '10:00');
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
      automationMode: newMode,
      inspirationReferences,
      ...(brandUrl ? { styleVault: { brandUrl } } : {}),
      automationSchedule: {
        enabled: false,
        postsPerWeek: skipSetup ? 3 : Math.max(1, Math.min(7, Number(newPostsPerWeek) || 3)),
        localTime,
        postingTimes: [localTime],
        mediaType: skipSetup ? 'video' : newMediaType,
        region: 'NP',
        prepLeadHours: 24,
        weeklySpendCapUsd: 0,
        destinations: ['facebook'],
      },
      createdAt: Date.now(),
    };
    setTemplates((prev) => [...prev, created]);
    setIsCreateOpen(false);
    setSelectedTemplateId(newId);
    setWorkspaceTab('general');
  };

  const handleCreateSubmit = (event) => {
    event.preventDefault();
    if (createStep === 0) {
      if (newName.trim()) setCreateStep(1);
      return;
    }
    if (createStep === 1) {
      if (agreedTerms) setCreateStep(2);
      return;
    }
    createTemplate();
  };

  const updateSelectedTemplate = (updates) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === selectedTemplateId ? { ...t, ...updates } : t))
    );
  };

  const updateTemplateById = (templateId, updates) => {
    setTemplates((prev) => prev.map((template) => template.id === templateId ? { ...template, ...updates } : template));
  };

  const openGroupEditor = (group = null) => {
    setEditingGroupId(group?.id || null);
    setGroupName(group?.name || '');
    setGroupColor(group?.color || GROUP_COLORS[0].id);
    setGroupTemplateIds(group?.templateIds || []);
    setGroupModalOpen(true);
  };

  const saveTemplateGroup = (event) => {
    event.preventDefault();
    const name = groupName.trim();
    if (!name || !groupTemplateIds.length) return;
    const id = editingGroupId || `group-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nextGroup = { id, name, color: groupColor, templateIds: groupTemplateIds };
    setTemplateGroups((groups) => [
      ...groups.filter((group) => group.id !== id).map((group) => ({ ...group, templateIds: group.templateIds.filter((templateId) => !groupTemplateIds.includes(templateId)) })).filter((group) => group.templateIds.length),
      nextGroup,
    ]);
    setGroupModalOpen(false);
  };

  const deleteTemplateGroup = (groupId) => {
    setTemplateGroups((groups) => groups.filter((group) => group.id !== groupId));
    setGroupModalOpen(false);
  };

  const createTemplateCopy = async (sourceId, copyStyleOnly = false) => {
    const source = templates.find((template) => template.id === sourceId);
    if (!source || copyingTemplate) return;
    setCopyingTemplate(true);
    setTemplateCopyError('');
    const newId = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    const codeNumber = templates.reduce((max, template) => Math.max(max, Number(template.code?.replace(/^T/, '')) || 0), 0) + 1;
    try {
      const assetMap = await cloneTemplateMediaAssets(source, newId, { includeCampaignMedia: !copyStyleOnly });
      const timestamp = Date.now();
      let created;
      if (copyStyleOnly) {
        created = {
          id: newId,
          code: `T${codeNumber}`,
          title: `${source.title} Style`,
          description: '',
          tags: '',
          tone: source.tone || 'Corporate Authoritative',
          creditCap: source.creditCap || 100,
          coverImage: source.coverImage || null,
          coverPosition: source.coverPosition ? { ...source.coverPosition } : undefined,
          coverZoom: source.coverZoom || 1,
          styleVault: remapAssetReferences(JSON.parse(JSON.stringify(source.styleVault || {})), assetMap),
          automationMode: 'manual',
          automationSchedule: { enabled: false, postsPerWeek: 3, localTime: '10:00', postingTimes: ['10:00'], mediaType: 'video', region: 'NP', prepLeadHours: 24, weeklySpendCapUsd: 0, destinations: ['facebook'] },
          createdAt: timestamp,
        };
      } else {
        created = remapAssetReferences(JSON.parse(JSON.stringify(source)), assetMap);
        created = {
          ...created,
          id: newId,
          code: `T${codeNumber}`,
          title: `${source.title} (Duplicate)`,
          createdAt: timestamp,
          automationSchedule: { ...(created.automationSchedule || {}), enabled: false, nextRunAt: null, lastError: '' },
          pendingScheduledPost: null,
          publishReview: { status: 'needs-review' },
          publishResult: null,
          publishEvents: [],
          automationEvents: [],
          imageEvents: [],
          videoEvents: [],
          engagementQueue: [],
          ...(created.imageJob ? { imageJob: { ...created.imageJob, id: `image-${newId}-${timestamp}` } } : {}),
          ...(created.videoJob ? { videoJob: { ...created.videoJob, id: `video-${newId}`, assetId: created.videoJob.assetId || `video-${newId}` } } : {}),
        };
      }
      setTemplates((current) => [...current, created]);
      setTemplateGroups((groups) => groups.map((group) => group.templateIds.includes(sourceId) ? { ...group, templateIds: [...group.templateIds, newId] } : group));
      setTemplateContextMenu(null);
      setSelectedTemplateId(newId);
      setActiveNav('templates');
      setWorkspaceTab('general');
    } catch (error) {
      setTemplateCopyError(error.message || 'Could not copy this template.');
    } finally {
      setCopyingTemplate(false);
    }
  };

  const showTemplateContextMenu = (event, templateId) => {
    event.preventDefault();
    setTemplateCopyError('');
    setTemplateContextMenu({
      templateId,
      x: Math.max(8, Math.min(event.clientX, window.innerWidth - 248)),
      y: Math.max(8, Math.min(event.clientY, window.innerHeight - 142)),
    });
  };

  const openDeleteTemplateConfirmation = (templateId) => {
    setDeleteTemplateTargetId(templateId);
    setDeleteTemplateNameInput('');
    setTemplateContextMenu(null);
    setDeleteTemplateOpen(true);
  };

  const deleteSelectedTemplate = async () => {
    const target = templates.find((template) => template.id === deleteTemplateTargetId) || selectedTemplate;
    if (!target || automationRuns[target.id] || deleteTemplateNameInput !== target.title) return;
    const templateId = target.id;
    try { await deleteTemplateMediaAssets(templateId); } catch (error) { console.warn('Could not remove all cached campaign media for the deleted template.', error); }
    setTemplates((prev) => prev.filter((template) => template.id !== templateId));
    setTemplateGroups((groups) => groups.map((group) => ({ ...group, templateIds: group.templateIds.filter((id) => id !== templateId) })));
    setTeam((members) => members.map((member) => ({ ...member, templateIds: (member.templateIds || []).filter((id) => id !== templateId) })));
    automationLocksRef.current.delete(templateId);
    setAutomationRuns((current) => { const next = { ...current }; delete next[templateId]; return next; });
    setSelectedTemplateId(null);
    setWorkspaceTab('general');
    setDeleteTemplateOpen(false);
    setDeleteTemplateTargetId(null);
    setDeleteTemplateNameInput('');
  };

  const handleCopyId = (id) => {
    navigator.clipboard?.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const addTeamMember = (event) => {
    event.preventDefault();
    const email = teamEmail.trim().toLowerCase();
    if (!email || team.some((member) => member.email === email)) return;
    setTeam((members) => [...members, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      email,
      role: teamRole,
      templateIds: teamRole === 'Manager' ? templates.map((template) => template.id) : teamTemplateAccess,
      status: 'Active',
    }]);
    setTeamEmail('');
    setTeamTemplateAccess([]);
  };

  const updateTeamMember = (memberId, updates) => {
    setTeam((members) => members.map((member) => member.id === memberId ? { ...member, ...updates } : member));
  };

  const openCoverCrop = (file) => {
    if (!file) return;
    const supportedTypes = ['image/png', 'image/gif', 'image/jpeg', 'image/webp'];
    if (!supportedTypes.includes(file.type)) {
      setCoverError('Use a PNG, GIF, JPG, or WEBP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setCoverError('The cover image must be 10 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCoverError('');
      setCoverDraft(String(reader.result));
      setCoverZoom(1);
      setCoverPosition({ x: 50, y: 50 });
    };
    reader.onerror = () => setCoverError('This image could not be opened. Try another file.');
    reader.readAsDataURL(file);
  };

  const saveCoverCrop = () => {
    updateSelectedTemplate({
      coverImage: coverDraft,
      coverPosition,
      coverZoom,
    });
    setCoverDraft(null);
  };

  const navigateTo = (page) => {
    setActiveNav(page);
    setSelectedTemplateId(null);
    setWorkspaceTab('general');
  };

  const saveOnboardingStage = (stage) => {
    try {
      if (stage === 'complete') window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'complete');
      else if (stage === 'connect') window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'connect');
      else window.localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    } catch (error) {
      console.warn('Unable to save onboarding progress.', error);
    }
  };

  const finishOnboarding = () => {
    saveOnboardingStage('complete');
    setOnboarding((current) => ({ ...current, open: false, stage: 'complete' }));
  };

  const startProductTour = () => {
    saveOnboardingStage('tour');
    setOnboarding({ open: true, stage: 'tour', tourStep: 0 });
    navigateToTourStep(0);
  };

  const navigateToTourStep = (index) => {
    const step = TOUR_STEPS[index];
    if (!step) return;
    setOnboarding((current) => ({ ...current, tourStep: index }));
    if (['home', 'templates', 'calendar'].includes(step.page)) {
      navigateTo(step.page);
      return;
    }
    setActiveNav('templates');
    setSelectedTemplateId(templates[0]?.id || null);
    setWorkspaceTab(step.page);
  };

  const openSocialAccounts = () => {
    saveOnboardingStage('connect');
    setOnboarding((current) => ({ ...current, open: false, stage: 'connect' }));
    setActiveNav('templates');
    setSelectedTemplateId(templates[0]?.id || null);
    setWorkspaceTab('oauth');
  };

  const reopenOnboarding = () => {
    setOnboarding({ open: true, stage: 'welcome', tourStep: 0 });
  };

  const closeSidebarOnMobile = () => {
    if (window.matchMedia('(max-width: 767px)').matches) setSidebarOpen(false);
  };

  const sortedTemplates = [...templates].sort((a, b) => {
    if (sortBy === 'name') return a.title.localeCompare(b.title);
    if (sortBy === 'group') {
      const groupName = (template) => templateGroups.find((group) => group.templateIds.includes(template.id))?.name || '';
      const aGroup = groupName(a);
      const bGroup = groupName(b);
      if (!aGroup && bGroup) return 1;
      if (aGroup && !bGroup) return -1;
      return aGroup.localeCompare(bGroup) || a.title.localeCompare(b.title);
    }
    if (sortBy === 'mode') {
      const modeRank = { manual: 0, hybrid: 1, ai: 2 };
      return (modeRank[a.automationMode || 'manual'] ?? 3) - (modeRank[b.automationMode || 'manual'] ?? 3) || a.title.localeCompare(b.title);
    }
    return a.createdAt - b.createdAt;
  });
  const normalizedSearch = templateSearchQuery.trim().toLocaleLowerCase();
  const searchActive = Boolean(normalizedSearch);
  const visibleTemplates = searchActive
    ? templates.filter((template) => template.title.toLocaleLowerCase().includes(normalizedSearch)).sort((a, b) => {
      const rank = (template) => {
        const title = template.title.toLocaleLowerCase();
        return title === normalizedSearch ? 0 : title.startsWith(normalizedSearch) ? 1 : 2;
      };
      return rank(a) - rank(b) || a.title.localeCompare(b.title);
    })
    : sortedTemplates;
  const templateGroupsForView = searchActive ? [] : templateGroups.map((group) => ({ ...group, templateIds: group.templateIds.filter((id) => visibleTemplates.some((template) => template.id === id)) })).filter((group) => group.templateIds.length);
  const orderedTemplateGroups = sortBy === 'group' ? [...templateGroupsForView].sort((a, b) => a.name.localeCompare(b.name)) : templateGroupsForView;
  const groupedTemplateIds = new Set(templateGroupsForView.flatMap((group) => group.templateIds));
  const ungroupedTemplates = searchActive ? visibleTemplates : visibleTemplates.filter((template) => !groupedTemplateIds.has(template.id));
  const templateCardSize = viewSize === 'small' ? 'w-40 h-64' : 'w-56 h-88';

  const renderTemplateCard = (tpl) => {
    const tags = (tpl.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean);
    const visibleTags = tags.slice(0, viewSize === 'small' ? 2 : tags.length);
    const modeLabel = ({ manual: 'Manual', hybrid: 'Hybrid', ai: 'AI' })[tpl.automationMode] || 'Manual';
    const scheduleEnabled = Boolean(tpl.automationSchedule?.enabled);
    const nextRunTimestamp = new Date(tpl.automationSchedule?.nextRunAt || '').getTime();
    const nextRunLabel = Number.isFinite(nextRunTimestamp) ? new Date(nextRunTimestamp).toLocaleString() : '';
    const scheduleComplete = !scheduleEnabled && Boolean(tpl.automationSchedule?.completedAt || tpl.automationSchedule?.status === 'completed');
    const pendingApproval = tpl.automationMode === 'hybrid' && tpl.pendingScheduledPost?.status === 'awaiting-approval';
    const scheduleBadge = pendingApproval
        ? { label: 'Pending approval', className: 'bg-amber-400 text-[#1F1F1F]', title: 'Hybrid content is waiting for your approval.' }
        : scheduleComplete
          ? { label: 'Schedule complete', className: 'bg-[#224b55] text-white', title: 'This schedule completed automatically.' }
          : scheduleEnabled
          ? { label: 'Schedule active', className: 'bg-emerald-700 text-white', title: `Schedule active${nextRunLabel ? ` · next run ${nextRunLabel}` : ' · next run time unavailable'}. Local runs require Relaython and its development server to stay open.` }
          : null;
    return <div
      key={tpl.id}
      role="button"
      tabIndex={0}
      onClick={() => { setSelectedTemplateId(tpl.id); setWorkspaceTab('general'); }}
      onContextMenu={(event) => showTemplateContextMenu(event, tpl.id)}
      onKeyDown={(event) => {
        if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') showTemplateContextMenu({ preventDefault: event.preventDefault.bind(event), clientX: event.currentTarget.getBoundingClientRect().left, clientY: event.currentTarget.getBoundingClientRect().bottom }, tpl.id);
        else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedTemplateId(tpl.id); setWorkspaceTab('general'); }
      }}
      className={`relative rounded-xl bg-[#FCFDFB] text-[#101719] p-3 flex flex-col items-center gap-1.5 shadow-lg border border-black/5 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer ${templateCardSize}`}
    >
      {scheduleBadge && <span title={scheduleBadge.title} className={`absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-1.5 rounded-lg border border-white/70 px-2.5 py-1.5 text-[9px] font-bold leading-none shadow-md ${scheduleBadge.className}`}><Clock3 className="h-3 w-3 shrink-0" />{scheduleBadge.label}</span>}
      <div className={`relative shrink-0 rounded-lg bg-[#101719]/5 flex items-center justify-center overflow-hidden font-bold text-[#101719] ${viewSize === 'small' ? 'aspect-square w-full text-sm' : 'aspect-square w-40 max-w-full text-base'}`}>
        {tpl.coverImage && <img src={tpl.coverImage} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${tpl.coverPosition?.x ?? 50}% ${tpl.coverPosition?.y ?? 50}%`, transform: `scale(${tpl.coverZoom || 1})` }} />}
        {!tpl.coverImage && tpl.code}
        {tpl.coverImage && <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-2 pt-6 text-left text-[10px] font-semibold text-white">{tpl.code}</span>}
      </div>
      <span className="w-full truncate text-center text-xs font-semibold text-[#101719]">{tpl.title}</span>
      {viewSize === 'large' && tpl.tone && <span className="max-w-full truncate rounded-full bg-[#224b55]/10 px-2 py-1 text-[9px] font-semibold text-[#224b55]">{tpl.tone}</span>}
      <div className="flex w-full flex-wrap justify-center gap-1">{visibleTags.map((tag) => <span key={tag} className="max-w-full truncate rounded-full border border-black/10 bg-black/[0.03] px-1.5 py-0.5 text-[9px] text-[#101719]/70">{tag}</span>)}{!tags.length && <span className="text-[9px] text-[#101719]/40">No tags</span>}</div>
      <span className="inline-flex items-center gap-1 rounded-full border border-[#224b55]/20 bg-[#224b55]/10 px-2 py-1 text-[9px] font-semibold text-[#224b55]">{modeLabel} mode</span>
      {viewSize === 'large' && tpl.description && <p className="line-clamp-2 w-full text-center text-[10px] leading-relaxed text-[#101719]/55">{tpl.description}</p>}
      {viewSize === 'large' && scheduleEnabled && <span className="max-w-full truncate text-[9px] font-medium text-[#101719]/50">{nextRunLabel ? `Next run · ${nextRunLabel}` : 'Next run time unavailable'}</span>}
    </div>;
  };

  const recentHomeTemplates = [...templates].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
  const homeTemplatesWithSchedules = [
    ...recentHomeTemplates,
    ...templates.filter((template) => template.automationSchedule?.enabled && !recentHomeTemplates.some((recent) => recent.id === template.id)),
  ];

  return (
    <div className="min-h-screen bg-[#1F1F1F] text-[#FCFDFB] flex flex-col">
      {/* Top Bar */}
      <header className="h-14 border-b border-white/10 bg-[#1F1F1F] px-4 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button type="button" onClick={reopenOnboarding} aria-label="Open onboarding and product tour" title="Getting started and product tour" className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-white/65 transition-colors hover:bg-white/10 hover:text-white">
            <CircleHelp className="h-4 w-4" />
            <span className="hidden sm:inline">Tour</span>
          </button>
          <button
            onClick={() => setSidebarOpen((s) => !s)}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={sidebarOpen}
            aria-controls="app-navigation"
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

          <button onClick={() => navigateTo('teams')} className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white/70 hover:text-white transition-colors">
            <Users className="w-3.5 h-3.5" />
            <span>Teams</span>
          </button>

          <div className="w-7 h-7 rounded-full bg-[#224b55] text-white flex items-center justify-center font-bold text-xs ring-1 ring-white/15">
            TG
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 flex">
        {/* Left Sidebar */}
        {sidebarOpen && (
          <>
          <button type="button" tabIndex={-1} aria-label="Close navigation" onClick={() => setSidebarOpen(false)} className="fixed inset-x-0 bottom-0 top-14 z-30 cursor-default bg-black/60 md:hidden" />
          <aside id="app-navigation" className="fixed bottom-0 left-0 top-14 z-40 w-72 max-w-[85vw] overflow-y-auto border-r border-white/10 bg-[#1F1F1F] p-3 shadow-2xl space-y-2 md:static md:z-auto md:h-auto md:w-60 md:max-w-none md:shrink-0 md:overflow-visible md:bg-transparent md:shadow-none">
            {!selectedTemplate ? (
              <div className="space-y-1">
                {[
                  { id: 'home', label: 'Home', icon: Home },
                  { id: 'calendar', label: 'Content Calendar', icon: CalendarDays },
                  { id: 'templates', label: 'Templates', icon: Layers },
                  { id: 'logs', label: 'Logs', icon: ScrollText },
                  { id: 'ai-providers', label: 'AI Providers', icon: KeyRound },
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        navigateTo(item.id);
                        closeSidebarOnMobile();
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
                  onClick={() => { setSelectedTemplateId(null); closeSidebarOnMobile(); }}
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
                    className="w-full appearance-none bg-[#2A2A2A] border border-white/10 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#FCFDFB] focus:outline-none focus:border-[#10B981]"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} • {t.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-white/60 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <button type="button" onClick={() => { navigateTo('calendar'); closeSidebarOnMobile(); }} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${activeNav === 'calendar' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}><CalendarDays className="h-4 w-4" />Content Calendar</button>

                {/* Grouped Workspace Navigation */}
                <div className="space-y-2">
                  {[
                    {
                      label: 'Overview',
                      items: [{ id: 'general', label: 'General Information', icon: Settings }],
                    },
                    {
                      label: 'Content',
                      items: [
                        { id: 'ideas', label: 'Idea Board', icon: Sparkles },
                        { id: 'video', label: 'Create Video', icon: Film },
                        { id: 'image', label: 'Create Image', icon: ImagePlus },
                        { id: 'post-reply', label: 'Post / Reply', icon: MessageCircleReply },
                        { id: 'preview', label: 'Media Preview', icon: Film },
                      ],
                    },
                    {
                      label: 'Insights',
                      items: [
                        { id: 'insights', label: 'Performance Insights', icon: BarChart3 },
                        { id: 'trends', label: 'Trend Radar', icon: Radar },
                        { id: 'inspiration', label: 'Inspiration Tracker', icon: ExternalLink },
                      ],
                    },
                    {
                      label: 'Settings',
                      items: [
                        { id: 'modes', label: 'Operational Mode', icon: Bot },
                        { id: 'oauth', label: 'Social OAuth', icon: KeyRound },
                        { id: 'vault', label: 'Style Vault', icon: ShieldCheck },
                        { id: 'delete-template', label: 'Delete template', icon: Trash2, danger: true },
                      ],
                    },
                  ].map((group) => (
                    <details key={group.label} open={group.items.some((item) => workspaceTab === item.id)} className="group">
                      <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45 transition-colors hover:bg-white/5 hover:text-white/70 [&::-webkit-details-marker]:hidden">
                        <span>{group.label}</span>
                        <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="mt-1 space-y-1">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = workspaceTab === item.id;
                          return (
                            <button
                              key={item.id}
                              onClick={() => { item.danger ? openDeleteTemplateConfirmation(selectedTemplate.id) : setWorkspaceTab(item.id); closeSidebarOnMobile(); }}
                              disabled={Boolean(item.danger && automationRuns[selectedTemplate.id])}
                              title={item.danger && automationRuns[selectedTemplate.id] ? 'Wait for the scheduled run to finish before deleting' : undefined}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${item.danger ? 'text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-40' :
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
                    </details>
                  ))}
                </div>
              </div>
            )}
          </aside>
          </>
        )}

        {/* Main Content */}
        {!selectedTemplate ? (
          activeNav === 'ai-providers' ? (
          <AIProviders />
          ) : activeNav === 'calendar' ? (
          <ContentCalendar templates={templates} onUpdateTemplate={updateTemplateById} automationRuns={automationRuns} onOpenTemplate={(templateId) => { setActiveNav('templates'); setSelectedTemplateId(templateId); setWorkspaceTab('general'); }} />
          ) : activeNav === 'home' ? (
          <main className="flex-1 px-6 sm:px-10 py-8 max-w-6xl space-y-8">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#224b55]">Technergy Engine</p>
              <h1 className="text-3xl font-bold tracking-tight">Campaign workspace</h1>
              <p className="max-w-2xl text-sm text-white/60">Create and organize brand guided campaigns. Your saved templates are stored in this browser.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <button onClick={() => navigateTo('templates')} className="rounded-xl border border-white/10 bg-white/[0.04] p-5 text-left hover:border-[#10B981]/50 transition-colors">
                <Layers className="mb-4 h-5 w-5 text-[#10B981]" />
                <span className="block text-2xl font-bold">{templates.length}</span>
                <span className="text-xs text-white/60">Saved templates</span>
                <span className="mt-4 block text-xs font-semibold text-[#ffd34d]">Browse templates →</span>
              </button>
              <button onClick={handleOpenCreate} className="rounded-xl border border-white/10 bg-white/[0.04] p-5 text-left hover:border-[#10B981]/50 transition-colors">
                <Plus className="mb-4 h-5 w-5 text-[#10B981]" />
                <span className="block text-lg font-bold">Start a campaign</span>
                <span className="text-xs text-white/60">Create a template for a new campaign.</span>
              </button>
            </div>
            <section className="space-y-3">
              <div><h2 className="text-sm font-semibold">Recently saved &amp; scheduled</h2><p className="mt-1 text-[10px] text-white/40">Scheduled templates stay listed here even when they aren’t among the five most recent.</p></div>
              {templates.length ? (
                <div className="divide-y divide-white/10 rounded-xl border border-white/10">
                  {homeTemplatesWithSchedules.map((template) => (
                    <button key={template.id} onClick={() => { setActiveNav('templates'); setSelectedTemplateId(template.id); setWorkspaceTab('general'); }} className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-white/[0.04]">
                      <span className="min-w-0"><span className="block truncate text-sm font-medium">{template.title}</span><span className="text-xs text-white/50">{template.code} · {template.tone}</span>{template.automationSchedule?.enabled && <span title="Schedule is enabled; local runs require Relaython and its development server to stay open" className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-300/[0.06] px-2 py-1 text-[9px] font-semibold text-emerald-200"><Clock3 className="h-3 w-3" />Schedule enabled · {template.automationMode === 'ai' ? 'AI' : template.automationMode === 'hybrid' ? 'Hybrid' : 'Manual'} · {Number(template.automationSchedule.postsPerWeek) || 1}/week</span>}</span>
                      <span className="text-xs text-[#10B981]">Open →</span>
                    </button>
                  ))}
                </div>
              ) : <p className="rounded-xl border border-dashed border-white/15 p-6 text-sm text-white/50">No templates yet. Create your first campaign template to get started.</p>}
            </section>
          </main>
          ) : activeNav === 'teams' ? (
          <main className="flex-1 px-6 sm:px-10 py-8 max-w-6xl space-y-7">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#224b55]">Workspace access</p><h1 className="mt-1 text-2xl font-bold">Teams</h1><p className="mt-2 text-sm text-white/60">Add collaborators and choose which templates they can access.</p></div>
              <span className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/60">{team.length} {team.length === 1 ? 'member' : 'members'}</span>
            </div>
            <form onSubmit={addTeamMember} className="grid gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-[1fr_180px_1fr_auto] md:items-end">
              <label className="text-xs text-white/70">Email address<input type="email" required value={teamEmail} onChange={(event) => setTeamEmail(event.target.value)} placeholder="name@company.com" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none" /></label>
              <label className="text-xs text-white/70">Access level<select value={teamRole} onChange={(event) => setTeamRole(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none">{ACCESS_LEVELS.map((role) => <option key={role}>{role}</option>)}</select></label>
              <fieldset className="text-xs text-white/70"><legend>Template access</legend><div className="mt-2 flex max-h-24 flex-wrap gap-2 overflow-auto">{templates.map((template) => <label key={template.id} className="flex items-center gap-1.5 rounded-md border border-white/10 px-2 py-1.5"><input type="checkbox" checked={teamRole === 'Manager' || teamTemplateAccess.includes(template.id)} disabled={teamRole === 'Manager'} onChange={(event) => setTeamTemplateAccess((ids) => event.target.checked ? [...ids, template.id] : ids.filter((id) => id !== template.id))} className="accent-[#10B981]" />{template.title}</label>)}</div></fieldset>
              <button type="submit" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 text-xs font-bold text-[#101719] hover:bg-[#2d626e]"><UserPlus className="h-4 w-4" />Add person</button>
            </form>
            <section className="overflow-hidden rounded-xl border border-white/10">
              <div className="grid grid-cols-[1fr_130px_1fr_40px] gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-white/45"><span>Person</span><span>Access level</span><span>Template access</span><span /></div>
              {team.length ? team.map((member) => <div key={member.id} className="grid grid-cols-[1fr_130px_1fr_40px] items-center gap-3 border-b border-white/5 px-4 py-3 last:border-0"><div className="flex min-w-0 items-center gap-3"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#224b55] text-xs font-bold">{member.email.slice(0, 1).toUpperCase()}</div><div className="min-w-0"><p className="truncate text-sm font-medium">{member.email}</p><p className="text-[10px] text-white/40">{member.status}</p></div></div><select value={member.role} onChange={(event) => { const role = event.target.value; updateTeamMember(member.id, { role, templateIds: role === 'Manager' ? templates.map((template) => template.id) : member.templateIds.filter((id) => templates.some((template) => template.id === id)) }); }} className="h-9 rounded-lg border border-white/10 bg-[#1F1F1F] px-2 text-xs text-white focus:border-[#10B981] focus:outline-none">{ACCESS_LEVELS.map((role) => <option key={role}>{role}</option>)}</select><div className="flex flex-wrap gap-1.5">{member.role === 'Manager' ? <span className="rounded-full bg-[#224b55]/40 px-2 py-1 text-[10px]">All templates</span> : templates.map((template) => <label key={template.id} className="flex items-center gap-1 rounded-full border border-white/10 px-2 py-1 text-[10px] text-white/65"><input type="checkbox" checked={member.templateIds.includes(template.id)} onChange={(event) => updateTeamMember(member.id, { templateIds: event.target.checked ? [...member.templateIds, template.id] : member.templateIds.filter((id) => id !== template.id) })} className="accent-[#10B981]" />{template.code}</label>)}</div><button aria-label={`Remove ${member.email}`} onClick={() => setTeam((members) => members.filter((item) => item.id !== member.id))} className="rounded-md p-2 text-white/40 hover:bg-rose-500/10 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button></div>) : <div className="p-10 text-center"><Users className="mx-auto mb-3 h-6 w-6 text-white/30" /><p className="text-sm font-medium">No collaborators yet</p><p className="mt-1 text-xs text-white/45">Add someone above to start assigning template access.</p></div>}
            </section>
            <p className="text-xs text-white/40">Team information is currently saved in this browser for the prototype. Invitations and account authentication will be connected with the backend.</p>
          </main>
          ) : activeNav === 'logs' ? (
          <CampaignActivityLog templates={templates} />
          ) : (
          <main className="flex-1 px-6 sm:px-10 py-8 max-w-6xl space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-bold tracking-tight text-[#FCFDFB]">
                  Templates
                </h1>
                <p className="text-xs text-white/65">
                  Build and dispatch brand-safe <span className="text-[#10B981]">media templates</span> for your Technergy growth engine.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => openGroupEditor()} disabled={!templates.length} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/75 transition hover:border-[#10B981]/40 hover:bg-[#10B981]/[0.06] disabled:cursor-not-allowed disabled:opacity-40"><Layers className="h-3.5 w-3.5" />Group templates</button>
                <button onClick={handleOpenCreate} className="px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#2d626e] text-[#101719] text-xs font-bold transition-colors shadow-sm">New Template</button>
              </div>
            </div>

            {/* Sort & View Toggle Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="text-white/60">Sort By:</span>
                <div className="relative">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="appearance-none bg-[#2A2A2A] border border-white/10 rounded-md pl-3 pr-8 py-1.5 text-xs text-[#FCFDFB] focus:outline-none focus:border-[#10B981]"
                  >
                    <option value="date">Date Created</option>
                    <option value="name">Name</option>
                    <option value="group">Group</option>
                    <option value="mode">Mode</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-white/60 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <div className="flex items-center" onMouseEnter={() => setTemplateSearchExpanded(true)} onMouseLeave={() => { if (!templateSearchQuery.trim() && document.activeElement !== templateSearchInputRef.current) setTemplateSearchExpanded(false); }}>
                  <button type="button" aria-label="Search templates by name" aria-expanded={templateSearchExpanded || Boolean(templateSearchQuery.trim())} onFocus={() => setTemplateSearchExpanded(true)} onClick={() => { setTemplateSearchExpanded(true); window.requestAnimationFrame(() => templateSearchInputRef.current?.focus()); }} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${templateSearchExpanded || templateSearchQuery.trim() ? 'border-[#10B981]/40 bg-[#10B981]/10 text-emerald-200' : 'border-white/10 bg-[#2A2A2A] text-white/55 hover:border-white/20 hover:text-white'}`}><Search className="h-3.5 w-3.5" /></button>
                  <input ref={templateSearchInputRef} tabIndex={templateSearchExpanded || templateSearchQuery.trim() ? 0 : -1} type="search" value={templateSearchQuery} onFocus={() => setTemplateSearchExpanded(true)} onBlur={() => { if (!templateSearchQuery.trim()) setTemplateSearchExpanded(false); }} onChange={(event) => setTemplateSearchQuery(event.target.value)} placeholder="Search templates" aria-label="Search template names" className={`h-8 overflow-hidden rounded-lg border bg-[#2A2A2A] text-xs text-white outline-none placeholder:text-white/30 transition-[width,opacity,margin,padding,border-color] duration-300 ease-out focus:border-[#10B981]/50 ${templateSearchExpanded || templateSearchQuery.trim() ? 'ml-2 w-48 border-white/10 px-3 opacity-100' : 'ml-0 w-0 border-transparent px-0 opacity-0'}`} />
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

            <div className="space-y-6 pt-2">
              {orderedTemplateGroups.length > 0 && <div className="flex flex-wrap items-start gap-4">
                {orderedTemplateGroups.map((group) => {
                  const color = GROUP_COLORS.find((option) => option.id === group.color) || GROUP_COLORS[0];
                  const members = sortedTemplates.filter((template) => group.templateIds.includes(template.id));
                  return <fieldset key={group.id} className="w-fit max-w-full rounded-2xl border p-3 sm:p-4" style={{ borderColor: `${color.value}55`, backgroundColor: `${color.value}0D` }}>
                    <legend className="ml-2 px-2"><span className="group/group-label inline-flex max-w-full items-center gap-0 rounded-md border py-1 pl-2.5 pr-2.5 transition-[background-color,border-color] duration-300 ease-out" style={{ borderColor: `${color.value}55`, backgroundColor: `${color.value}20`, color: color.value }}><span className="max-w-48 truncate text-xs font-semibold">{group.name}</span><button type="button" onClick={() => openGroupEditor(group)} aria-label={`Edit ${group.name}`} className="ml-0 inline-flex w-0 shrink-0 origin-left scale-x-0 overflow-hidden rounded p-0 opacity-0 transition-[width,margin,transform,opacity,padding] duration-300 ease-out group-hover/group-label:ml-1 group-hover/group-label:w-5 group-hover/group-label:scale-x-100 group-hover/group-label:p-1 group-hover/group-label:opacity-80 focus:ml-1 focus:w-5 focus:scale-x-100 focus:p-1 focus:opacity-100 hover:bg-black/10"><Pencil className="h-3 w-3 shrink-0" /></button></span></legend>
                    <div className="flex max-w-full flex-wrap gap-4">{members.map(renderTemplateCard)}</div>
                  </fieldset>;
                })}
              </div>}

              <section className="space-y-3">
                {(ungroupedTemplates.length > 0 || !templateGroupsForView.length) && <div className="flex items-center justify-between gap-3"><h2 className="text-xs font-semibold text-white/80">{searchActive ? 'Search results' : templateGroupsForView.length ? 'Ungrouped templates' : 'My Templates'}</h2>{searchActive && <span className="text-[10px] text-white/35">{ungroupedTemplates.length} matches</span>}{!searchActive && templateGroupsForView.length > 0 && <span className="text-[10px] text-white/35">{ungroupedTemplates.length} ungrouped</span>}</div>}
                <div className="flex flex-wrap gap-4">
                  {ungroupedTemplates.map(renderTemplateCard)}
                  {visibleTemplates.length === 0 && <p className="rounded-xl border border-dashed border-white/15 px-4 py-5 text-xs text-white/45">No templates match “{templateSearchQuery}”.</p>}
                  <div onClick={handleOpenCreate} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') handleOpenCreate(); }} className={`rounded-xl bg-[#FCFDFB] text-[#101719] p-3 flex flex-col items-center justify-center gap-2 shadow-lg border-2 border-dashed border-[#101719]/20 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#10B981] cursor-pointer select-none ${templateCardSize}`}><Plus className="w-6 h-6 text-[#101719]" /><span className="text-xs font-semibold text-[#101719]">Add Template</span></div>
                </div>
              </section>
            </div>
          </main>
          )
        ) : (
          /* Template Workspace View (Image 2 style) */
          <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 max-w-6xl space-y-6">
            {workspaceTab === 'general' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row gap-8 items-start">
                  {/* App / Template Icon */}
                  <div className="space-y-2 shrink-0">
                    <span className="text-xs font-semibold text-white/80 block">
                      Template Icon
                    </span>
                    <div className="group relative h-40 w-40 overflow-hidden rounded-xl border border-white/15 bg-[#FCFDFB] text-[#101719] shadow-lg">
                      {selectedTemplate.coverImage && <img src={selectedTemplate.coverImage} alt="Template icon preview" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${selectedTemplate.coverPosition?.x ?? 50}% ${selectedTemplate.coverPosition?.y ?? 50}%`, transform: `scale(${selectedTemplate.coverZoom || 1})` }} />}
                      {!selectedTemplate.coverImage && <div className="flex h-full items-center justify-center border-2 border-dashed border-black/15 text-2xl font-bold">{selectedTemplate.code}</div>}
                      {selectedTemplate.coverImage && <span className="absolute bottom-2 left-2 rounded bg-black/65 px-2 py-1 text-xs font-bold text-white">{selectedTemplate.code}</span>}
                      <div className="absolute right-2 top-2 flex gap-1.5">
                        <label title={selectedTemplate.coverImage ? 'Change cover' : 'Add cover'} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-black/65 text-white shadow transition hover:bg-black/85"><Pencil className="h-4 w-4" /><input type="file" accept="image/png,image/gif,image/jpeg,image/webp" className="sr-only" onChange={(event) => { openCoverCrop(event.target.files?.[0]); event.target.value = ''; }} /></label>
                        {selectedTemplate.coverImage && <button title="Delete cover" aria-label="Delete cover image" onClick={() => updateSelectedTemplate({ coverImage: null })} className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-black/65 text-white shadow transition hover:bg-rose-600"><Trash2 className="h-4 w-4" /></button>}
                      </div>
                    </div>
                    {coverError && <p role="alert" className="max-w-56 text-[11px] text-rose-300">{coverError}</p>}
                    <p className="text-[10px] text-white/45 leading-relaxed">
                      Cover requirements<br />
                      1024 × 1024 · 1:1<br />
                      PNG, GIF, JPG, WEBP · Max 10 MB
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
                        className="w-full h-10 px-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] focus:outline-none focus:border-[#10B981]"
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
                        className="w-full p-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] focus:outline-none focus:border-[#10B981]"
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
                        className="w-full h-10 px-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] focus:outline-none focus:border-[#10B981]"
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
                          className="w-full h-10 px-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] focus:outline-none focus:border-[#10B981]"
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
                          className="w-full h-10 px-3 rounded-lg bg-[#2A2A2A] border border-white/10 text-sm text-[#FCFDFB] font-mono focus:outline-none focus:border-[#10B981]"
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#10B981] hover:bg-[#2d626e] text-[#101719] text-xs font-bold transition-colors"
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

            {workspaceTab === 'ideas' && <IdeaBoard template={selectedTemplate} onUpdate={updateSelectedTemplate} onOpenInspiration={() => setWorkspaceTab('inspiration')} onContinue={() => {
              if (selectedTemplate.ideaBoard?.generationMode === 'image') {
                updateSelectedTemplate({ imageSettings: { ...selectedTemplate.imageSettings, prompt: selectedTemplate.ideaBoard?.script || selectedTemplate.imageSettings?.prompt || '' } });
                setWorkspaceTab('image');
              } else {
                updateSelectedTemplate({ videoSettings: { ...selectedTemplate.videoSettings, visualPrompt: selectedTemplate.ideaBoard?.script || selectedTemplate.videoSettings?.visualPrompt || '' } });
                setWorkspaceTab('video');
              }
            }} />}

            {workspaceTab === 'trends' && <TrendRadar template={selectedTemplate} onUpdate={updateSelectedTemplate} onOpenIdeas={() => setWorkspaceTab('ideas')} />}

            {workspaceTab === 'inspiration' && <InspirationTracker template={selectedTemplate} onUpdate={updateSelectedTemplate} onOpenIdeas={() => setWorkspaceTab('ideas')} />}

            {workspaceTab === 'insights' && <InsightsDashboard template={selectedTemplate} onReconnect={() => setWorkspaceTab('oauth')} onUseCompetitorBaseline={(post) => {
              const caption = String(post.caption || '').trim();
              const hashtags = [...new Set(caption.match(/#[\p{L}\p{N}_]+/gu) || [])];
              const referenceName = post.sourceReferenceName || post.pageName || 'the competitor Page';
              const baselinePrompt = `Use this fetched public Facebook post as a creative baseline for an original campaign post. Do not copy its wording, claim affiliation, or reuse distinctive creative. Study the caption structure, hook, tone, pacing, CTA, and hashtag pattern, then create a new post for this campaign with a similar structural rhythm and our own brand voice. Reuse a hashtag only if it directly fits our campaign or an active trend keyword; otherwise suggest relevant alternatives.\n\nReference account: ${referenceName}\nReference caption: ${caption || '(No caption was returned; use available post format and engagement context only.)'}\nReference hashtags: ${hashtags.length ? hashtags.join(' ') : 'None'}\nPost format: ${post.isVideo ? 'Video' : 'Image or text'}\nViews: ${post.views ?? 'Unavailable'}; interactions: ${Number(post.reactions || 0) + Number(post.comments || 0) + Number(post.shares || 0)}`;
              updateSelectedTemplate({ ideaBoard: { ...(selectedTemplate.ideaBoard || {}), pendingPrompt: baselinePrompt } });
              setWorkspaceTab('ideas');
            }} />}

            {workspaceTab === 'modes' && <OperationalModes template={selectedTemplate} onUpdate={updateSelectedTemplate} onOpenReview={() => setWorkspaceTab('preview')} onConnectSocials={() => setWorkspaceTab('oauth')} automationRun={automationRuns[selectedTemplate.id]} />}

            {workspaceTab === 'video' && <VideoWorkspace template={selectedTemplate} onUpdate={updateSelectedTemplate} onBackToIdeas={() => setWorkspaceTab('ideas')} onReviewToPreview={() => setWorkspaceTab('preview')} providerStatus={providerStatus} />}
            {workspaceTab === 'image' && <ImageWorkspace template={selectedTemplate} onUpdate={updateSelectedTemplate} providerStatus={providerStatus} onOpenPostReply={() => setWorkspaceTab('post-reply')} onReviewToPreview={() => setWorkspaceTab('preview')} />}
            {workspaceTab === 'post-reply' && <PostReplyWorkspace template={selectedTemplate} onUpdate={updateSelectedTemplate} onConnect={() => setWorkspaceTab('oauth')} />}

            {workspaceTab === 'preview' && <CampaignMediaReview template={selectedTemplate} onUpdate={updateSelectedTemplate} onBackToVideo={() => setWorkspaceTab('video')} onBackToImage={() => setWorkspaceTab('image')} onConnectSocials={() => setWorkspaceTab('oauth')} />}

            {workspaceTab === 'oauth' && <MetaConnections />}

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
                      <textarea rows={3} value={selectedTemplate.styleVault?.voice || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, voice: e.target.value } })} placeholder="E.g. clear, curious, confident; explain technical ideas in plain language." className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" />
                    </label>
                    <label className="block text-xs text-white/70">Words or phrases to use <span className="text-white/40">(one per line)</span>
                      <textarea rows={3} value={selectedTemplate.styleVault?.preferredPhrases || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, preferredPhrases: e.target.value } })} placeholder={'e.g. built for growth\nfrom idea to launch'} className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" />
                    </label>
                    <label className="block text-xs text-white/70">Words or styles to avoid <span className="text-white/40">(one per line)</span>
                      <textarea rows={3} value={selectedTemplate.styleVault?.avoidList || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, avoidList: e.target.value } })} placeholder={'e.g. guaranteed results\nexcessive hype'} className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" />
                    </label>
                  </div>
                  <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-5">
                    <h3 className="text-sm font-semibold">Visual direction</h3>
                    <StyleVaultAssets key={selectedTemplate.id} template={selectedTemplate} onUpdate={updateSelectedTemplate} />
                    <label className="block text-xs text-white/70">Visual style notes
                      <textarea rows={4} value={selectedTemplate.styleVault?.visualStyle || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, visualStyle: e.target.value } })} placeholder="Describe the composition, pacing, lighting, typography, and overall feel." className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" />
                    </label>
                    <label className="block text-xs text-white/70">Reference links <span className="text-white/40">(one URL per line)</span>
                      <textarea rows={3} value={selectedTemplate.styleVault?.referenceLinks || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, referenceLinks: e.target.value } })} placeholder={'https://example.com/post-you-like'} className="mt-2 w-full rounded-lg border border-white/10 bg-[#1F1F1F] p-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" />
                    </label>
                    <label className="block text-xs text-white/70">Color cues <span className="text-white/40">(names or hex codes)</span>
                      <input type="text" value={selectedTemplate.styleVault?.colorCues || ''} onChange={(e) => updateSelectedTemplate({ styleVault: { ...selectedTemplate.styleVault, colorCues: e.target.value } })} placeholder="#224b55, charcoal, warm white" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white placeholder:text-white/30 focus:border-[#10B981] focus:outline-none" />
                    </label>
                  </div>
                </div>
                <p className="text-xs text-white/40">Saved automatically in this browser with this template. Visual notes and optional brand images guide image and video generation.</p>
              </section>
            )}

            {workspaceTab !== 'general' && workspaceTab !== 'vault' && workspaceTab !== 'ideas' && workspaceTab !== 'video' && workspaceTab !== 'image' && workspaceTab !== 'post-reply' && workspaceTab !== 'preview' && workspaceTab !== 'oauth' && workspaceTab !== 'trends' && workspaceTab !== 'inspiration' && workspaceTab !== 'insights' && workspaceTab !== 'modes' && (
              <div className="rounded-xl bg-[#FCFDFB] text-[#101719] p-8 shadow-lg space-y-2">
                <div className="flex items-center gap-2 text-xs font-mono uppercase text-[#10B981] font-bold">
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

      {coverDraft && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="cover-crop-title">
          <section className="w-full max-w-2xl space-y-5 rounded-2xl border border-white/10 bg-[#202020] p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-3"><div><h2 id="cover-crop-title" className="text-lg font-bold">Crop template icon</h2><p className="mt-1 text-xs text-white/55">Square 1:1 crop · output 1024 × 1024. Drag the image to frame it.</p></div><button aria-label="Cancel cover crop" onClick={() => setCoverDraft(null)} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button></div>
            <div className="flex justify-center rounded-xl border border-white/10 bg-black/30 p-4">
              <div className="relative aspect-square w-full max-w-md touch-none overflow-hidden rounded-lg border-2 border-white bg-black" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); event.currentTarget.dataset.dragX = String(event.clientX); event.currentTarget.dataset.dragY = String(event.clientY); }} onPointerMove={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; const rect = event.currentTarget.getBoundingClientRect(); const dx = event.clientX - Number(event.currentTarget.dataset.dragX || event.clientX); const dy = event.clientY - Number(event.currentTarget.dataset.dragY || event.clientY); event.currentTarget.dataset.dragX = String(event.clientX); event.currentTarget.dataset.dragY = String(event.clientY); setCoverPosition((position) => ({ x: Math.max(0, Math.min(100, position.x - (dx / rect.width) * 100 / coverZoom)), y: Math.max(0, Math.min(100, position.y - (dy / rect.height) * 100 / coverZoom)) })); }} onPointerUp={(event) => event.currentTarget.releasePointerCapture(event.pointerId)}>
                <img src={coverDraft} alt="Square template icon crop preview" draggable="false" className="pointer-events-none h-full w-full select-none object-cover" style={{ objectPosition: `${coverPosition.x}% ${coverPosition.y}%`, transform: `scale(${coverZoom})` }} />
                <div className="pointer-events-none absolute inset-0 border border-white/50" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4"><label className="flex min-w-52 flex-1 items-center gap-3 text-xs text-white/65"><ZoomOut className="h-4 w-4" /><input aria-label="Cover zoom" type="range" min="1" max="3" step="0.05" value={coverZoom} onChange={(event) => setCoverZoom(Number(event.target.value))} className="flex-1 accent-[#10B981]" /><ZoomIn className="h-4 w-4" /></label><span className="text-xs text-white/45">{Math.round(coverZoom * 100)}%</span></div>
            <div className="flex justify-end gap-2 border-t border-white/10 pt-4"><button onClick={() => setCoverDraft(null)} className="rounded-lg px-4 py-2 text-xs font-semibold text-white/70 hover:bg-white/10">Cancel</button><button onClick={saveCoverCrop} className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#101719] hover:bg-emerald-400">Save cover</button></div>
          </section>
        </div>
      )}

      {deleteTemplateOpen && deleteTemplateTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-template-title">
          <section className="w-full max-w-md space-y-4 rounded-2xl border border-rose-400/20 bg-[#262626] p-6 shadow-2xl">
            <div><h2 id="delete-template-title" className="text-lg font-bold text-rose-200">Delete {deleteTemplateTarget.title}?</h2><p className="mt-2 text-sm leading-relaxed text-white/60">This permanently removes the template, its schedule and activity history, and its saved campaign images and videos from this browser. This cannot be undone.</p></div>
            <label className="block text-xs text-white/65">Type <span className="font-semibold text-white">{deleteTemplateTarget.title}</span> exactly to confirm<input autoFocus value={deleteTemplateNameInput} onChange={(event) => setDeleteTemplateNameInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && deleteTemplateNameInput === deleteTemplateTarget.title && !automationRuns[deleteTemplateTarget.id]) deleteSelectedTemplate(); }} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#1F1F1F] px-3 text-sm text-white outline-none focus:border-rose-400/60" /></label>
            {automationRuns[deleteTemplateTarget.id] && <p role="status" className="text-xs text-amber-200">Wait for this template’s active automation run to finish before deleting it.</p>}
            <div className="flex justify-end gap-2 border-t border-white/10 pt-4"><button type="button" onClick={() => { setDeleteTemplateOpen(false); setDeleteTemplateTargetId(null); setDeleteTemplateNameInput(''); }} className="rounded-lg px-4 py-2 text-xs font-semibold text-white/70 hover:bg-white/5">Cancel</button><button type="button" onClick={deleteSelectedTemplate} disabled={deleteTemplateNameInput !== deleteTemplateTarget.title || Boolean(automationRuns[deleteTemplateTarget.id])} className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" />Delete template</button></div>
          </section>
        </div>
      )}

      {templateContextMenu && (
        <div className="fixed inset-0 z-[100]" onContextMenu={(event) => event.preventDefault()}>
          <button type="button" aria-label="Close template menu" onClick={() => setTemplateContextMenu(null)} className="absolute inset-0 h-full w-full cursor-default" />
          <div ref={templateMenuRef} tabIndex={-1} role="menu" aria-label="Template options" onClick={(event) => event.stopPropagation()} className="fixed z-[101] w-60 overflow-hidden rounded-xl border border-white/10 bg-[#252929] p-1.5 shadow-2xl outline-none" style={{ left: templateContextMenu.x, top: templateContextMenu.y }}>
            <p className="px-2.5 pb-1.5 pt-1 text-[9px] font-bold uppercase tracking-[0.15em] text-white/35">Copy template</p>
            <button type="button" role="menuitem" disabled={copyingTemplate} onClick={() => createTemplateCopy(templateContextMenu.templateId)} className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/[0.06] disabled:opacity-50"><Copy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" /><span><span className="block text-xs font-semibold text-white/85">Duplicate with all data</span><span className="mt-0.5 block text-[9px] leading-relaxed text-white/40">Copy its content, settings, style, and saved media.</span></span></button>
            <button type="button" role="menuitem" disabled={copyingTemplate} onClick={() => createTemplateCopy(templateContextMenu.templateId, true)} className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/[0.06] disabled:opacity-50"><Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" /><span><span className="block text-xs font-semibold text-white/85">Copy style only</span><span className="mt-0.5 block text-[9px] leading-relaxed text-white/40">Keep brand style and images; start with a blank campaign.</span></span></button>
            <div className="my-1 border-t border-white/[0.08]" />
            <button type="button" role="menuitem" disabled={copyingTemplate || Boolean(automationRuns[templateContextMenu.templateId])} onClick={() => openDeleteTemplateConfirmation(templateContextMenu.templateId)} className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-rose-400/10 disabled:opacity-50"><Trash2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" /><span><span className="block text-xs font-semibold text-rose-200">Delete this template</span><span className="mt-0.5 block text-[9px] leading-relaxed text-white/40">Requires typing the template name to confirm.</span></span></button>
            {copyingTemplate && <p role="status" className="px-2.5 py-2 text-[10px] text-emerald-200">Copying template and media…</p>}
            {templateCopyError && <p role="alert" className="px-2.5 py-2 text-[10px] text-rose-200">{templateCopyError}</p>}
          </div>
        </div>
      )}

      {groupModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="template-group-title">
          <form onSubmit={saveTemplateGroup} className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#222626] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4 sm:px-6"><div><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#10B981]">Organize your workspace</p><h2 id="template-group-title" className="mt-1 text-lg font-bold">{editingGroupId ? 'Edit template group' : 'Create a template group'}</h2><p className="mt-1 text-[10px] text-white/45">Choose a name, accent color, and the templates that belong together.</p></div><button type="button" onClick={() => setGroupModalOpen(false)} aria-label="Close group editor" className="rounded-lg p-2 text-white/45 hover:bg-white/5 hover:text-white"><X className="h-4 w-4" /></button></div>
            <div className="max-h-[65vh] space-y-5 overflow-y-auto p-5 sm:p-6">
              <label className="block text-xs font-medium text-white/65">Group name<input autoFocus required maxLength={60} value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="e.g. Product launches" className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#191d1d] px-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#10B981]/60" /></label>
              <fieldset><legend className="text-xs font-medium text-white/65">Choose a color</legend><div className="mt-2 flex flex-wrap gap-2">{GROUP_COLORS.map((color) => <button key={color.id} type="button" onClick={() => setGroupColor(color.id)} aria-label={`${color.label} group color`} aria-pressed={groupColor === color.id} className={`flex items-center gap-2 rounded-full border px-3 py-2 text-[10px] transition ${groupColor === color.id ? 'border-white/30 bg-white/[0.07] text-white' : 'border-white/10 text-white/50 hover:border-white/20'}`}><span className="h-3 w-3 rounded-full" style={{ backgroundColor: color.value, boxShadow: groupColor === color.id ? `0 0 12px ${color.value}90` : 'none' }} />{color.label}</button>)}</div></fieldset>
              <fieldset><legend className="text-xs font-medium text-white/65">Select templates <span className="font-normal text-white/35">· {groupTemplateIds.length} selected</span></legend><p className="mt-1 text-[10px] text-white/35">A template belongs to one group. Selected templates move out of their current group.</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{templates.map((template) => { const checked = groupTemplateIds.includes(template.id); return <label key={template.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${checked ? 'border-[#10B981]/35 bg-[#10B981]/[0.05]' : 'border-white/[0.07] bg-[#191d1d] hover:border-white/15'}`}><input type="checkbox" checked={checked} onChange={(event) => setGroupTemplateIds((ids) => event.target.checked ? [...ids, template.id] : ids.filter((id) => id !== template.id))} className="h-4 w-4 shrink-0 accent-[#10B981]" /><span className="min-w-0"><span className="block truncate text-xs font-medium text-white/80">{template.title}</span><span className="mt-0.5 block text-[9px] text-white/35">{template.code}</span></span></label>; })}</div></fieldset>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] bg-black/10 px-5 py-4 sm:px-6"><div>{editingGroupId && <button type="button" onClick={() => deleteTemplateGroup(editingGroupId)} className="rounded-lg px-3 py-2 text-[10px] font-semibold text-rose-200/70 transition hover:bg-rose-400/10 hover:text-rose-100">Delete group</button>}</div><div className="flex gap-2"><button type="button" onClick={() => setGroupModalOpen(false)} className="rounded-lg px-3 py-2 text-xs font-medium text-white/50 hover:bg-white/5 hover:text-white">Cancel</button><button type="submit" disabled={!groupName.trim() || !groupTemplateIds.length} className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#101719] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40">{editingGroupId ? 'Save group' : 'Create group'}</button></div></div>
          </form>
        </div>
      )}

      {/* Create Template Modal (Image 1 style) */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreateSubmit} className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/10 bg-[#202323] shadow-[0_30px_100px_rgba(0,0,0,0.6)]">
            <div className="relative overflow-hidden border-b border-white/[0.07] px-6 pb-5 pt-6 sm:px-8">
              <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[#10B981]/10 blur-3xl" />
              <div className="relative flex items-start justify-between gap-4">
                <div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#10B981]">Template setup · 0{createStep + 1} / 03</p><h2 className="mt-2 text-xl font-bold text-[#FCFDFB]">{['Give it a name', 'Pick your workflow', 'Add a few details'][createStep]}</h2><p className="mt-1 text-xs text-white/45">{['Start with a clear name. You can change it any time.', 'Choose how much control you want over each campaign.', 'Optional now. You can edit everything in the template.'][createStep]}</p></div>
                <button type="button" onClick={() => setIsCreateOpen(false)} aria-label="Close template setup" className="rounded-full border border-white/10 bg-white/[0.04] p-2 text-white/50 transition hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
              </div>
              <div className="relative mt-5 flex gap-2" aria-label="Setup progress">{[0, 1, 2].map((step) => <div key={step} className={`h-1 flex-1 rounded-full transition-all duration-500 ${step <= createStep ? 'bg-[#10B981] shadow-[0_0_12px_rgba(16,185,129,0.45)]' : 'bg-white/10'}`} />)}</div>
            </div>

            <div key={createStep} className="px-6 py-6 transition-all duration-300 sm:px-8">
              {createStep === 0 && <div className="space-y-5 py-4">
                <div className="rounded-2xl border border-white/[0.07] bg-[#181b1b] p-5"><label htmlFor="new-template-name" className="mb-2 block text-xs font-semibold text-white/70">Template name</label><input id="new-template-name" type="text" required autoFocus value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="e.g. Weekly Tech News" className="h-14 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 text-base text-white outline-none transition placeholder:text-white/25 focus:border-[#10B981]/70 focus:bg-[#10B981]/[0.03]" /><p className="mt-3 text-[10px] text-white/35">A name helps your team find this campaign later.</p></div>
              </div>}

              {createStep === 1 && <div className="space-y-3">
                {[
                  ['manual', 'Manual', 'You shape the idea, generate media, and approve each post.', <Hand className="h-5 w-5" />],
                  ['hybrid', 'Hybrid', 'AI prepares the campaign. You review and approve before publishing.', <Users className="h-5 w-5" />],
                  ['ai', 'AI', 'AI prepares and publishes on the schedule you configure.', <Bot className="h-5 w-5" />],
                ].map(([mode, label, detail, Icon]) => <button key={mode} type="button" onClick={() => setNewMode(mode)} className={`group flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all duration-200 ${newMode === mode ? 'border-[#10B981]/60 bg-[#10B981]/[0.08] shadow-[0_0_28px_rgba(16,185,129,0.08)]' : 'border-white/[0.08] bg-[#181b1b] hover:border-white/20 hover:bg-white/[0.03]'}`}><span className={`rounded-xl border p-3 transition ${newMode === mode ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]' : 'border-white/10 bg-white/[0.03] text-white/50 group-hover:text-white/80'}`}>{Icon}</span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-white/90">{label}</span><span className="mt-1 block text-[11px] leading-relaxed text-white/45">{detail}</span></span><span className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${newMode === mode ? 'border-[#10B981] bg-[#10B981] text-[#10201b]' : 'border-white/15 text-transparent'}`}><Check className="h-3 w-3" /></span></button>)}
                {newMode === 'ai' && <p className="rounded-xl border border-amber-300/15 bg-amber-300/[0.04] px-4 py-3 text-[10px] leading-relaxed text-amber-100/65">AI publishing only starts after you configure and enable a schedule inside the template.</p>}
                <label className="flex items-start gap-2.5 rounded-xl pt-2 text-[10px] leading-relaxed text-white/50"><input type="checkbox" checked={agreedTerms} onChange={(event) => setAgreedTerms(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#10B981]" /><span>By continuing, you agree to the Technergy <span className="text-[#10B981]">Brand-Safe Media Terms</span> and <span className="text-[#10B981]">Harness Policy</span>.</span></label>
              </div>}

              {createStep === 2 && <div className="max-h-[52vh] space-y-4 overflow-y-auto pr-1">
                <section className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#181b1b] p-4"><div><h3 className="text-xs font-semibold text-white/85">Brand and inspiration <span className="font-normal text-white/35">· optional</span></h3><p className="mt-1 text-[10px] text-white/40">We’ll place these in the matching sections of your template.</p></div><label className="block text-[10px] text-white/55">Brand website<input type="url" value={newBrandUrl} onChange={(event) => setNewBrandUrl(event.target.value)} placeholder="https://yourbrand.com" className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#242828] px-3 text-xs text-white placeholder:text-white/25 outline-none focus:border-[#10B981]/60" /></label><label className="block text-[10px] text-white/55">Inspiration links <span className="text-white/30">· one per line</span><textarea rows={2} value={newReferenceUrls} onChange={(event) => { setNewReferenceUrls(event.target.value); setCreateTemplateError(''); }} placeholder="https://example.com/campaign" className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#242828] p-3 text-xs text-white placeholder:text-white/25 outline-none focus:border-[#10B981]/60" /></label>{createTemplateError && <p role="alert" className="text-[10px] text-rose-200">{createTemplateError}</p>}</section>
                <section className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#181b1b] p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="text-xs font-semibold text-white/85">Schedule idea</h3><p className="mt-1 text-[10px] text-white/40">Suggested start: 3 posts weekly at 10:00 local time.</p></div><span className="rounded-full border border-[#10B981]/20 bg-[#10B981]/[0.06] px-2 py-1 text-[9px] font-medium text-emerald-200/80">Saved paused</span></div><div className="grid grid-cols-3 gap-2"><label className="text-[9px] text-white/50">Posts / week<input type="number" min="1" max="7" value={newPostsPerWeek} onChange={(event) => setNewPostsPerWeek(event.target.value)} className="mt-1.5 h-9 w-full rounded-lg border border-white/10 bg-[#242828] px-2 text-xs text-white outline-none focus:border-[#10B981]/60" /></label><label className="text-[9px] text-white/50">Local time<input type="time" value={newPostingTime} onChange={(event) => setNewPostingTime(event.target.value)} className="mt-1.5 h-9 w-full rounded-lg border border-white/10 bg-[#242828] px-2 text-xs text-white outline-none focus:border-[#10B981]/60" /></label><label className="text-[9px] text-white/50">Format<select value={newMediaType} onChange={(event) => setNewMediaType(event.target.value)} className="mt-1.5 h-9 w-full rounded-lg border border-white/10 bg-[#242828] px-2 text-xs text-white outline-none focus:border-[#10B981]/60"><option value="video">Video</option><option value="image">Image</option></select></label></div></section>
              </div>}
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.07] bg-black/10 px-6 py-4 sm:px-8">
              {createStep > 0 ? <button type="button" onClick={() => { setCreateTemplateError(''); setCreateStep(createStep - 1); }} className="rounded-lg px-3 py-2 text-xs font-semibold text-white/50 transition hover:bg-white/5 hover:text-white">Back</button> : <button type="button" onClick={() => setIsCreateOpen(false)} className="rounded-lg px-3 py-2 text-xs font-semibold text-white/50 transition hover:bg-white/5 hover:text-white">Cancel</button>}
              {createStep === 0 ? <button type="submit" disabled={!newName.trim()} className="inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-5 py-2.5 text-xs font-bold text-[#101719] shadow-[0_5px_20px_rgba(16,185,129,0.15)] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40">Choose a mode <span aria-hidden="true">→</span></button>
                : createStep === 1 ? <button type="submit" disabled={!agreedTerms} className="inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-5 py-2.5 text-xs font-bold text-[#101719] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40">Next <span aria-hidden="true">→</span></button>
                  : <div className="flex items-center gap-2"><button type="button" onClick={() => createTemplate(true)} className="rounded-lg px-3 py-2 text-[10px] font-semibold text-white/45 transition hover:bg-white/5 hover:text-white">Skip setup</button><button type="submit" className="rounded-xl bg-[#10B981] px-5 py-2.5 text-xs font-bold text-[#101719] transition hover:bg-emerald-300">Create template</button></div>}
            </div>
          </form>
        </div>
      )}
      <OnboardingGuide
        open={onboarding.open}
        stage={onboarding.stage}
        tourStep={onboarding.tourStep}
        onStartTour={startProductTour}
        onSkip={finishOnboarding}
        onOpenConnections={openSocialAccounts}
        onTourStep={(tourStep) => setOnboarding((current) => ({ ...current, tourStep }))}
        onFinishTour={finishOnboarding}
        onNavigateTour={navigateToTourStep}
      />
    </div>
  );
}
