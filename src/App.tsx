import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  ClipboardList,
  Download,
  FileInput,
  Layers,
  ShieldAlert,
  Sparkles,
  Users
} from 'lucide-react';
import {
  AcceleratorPackage,
  ComplianceStatus,
  EngineMode,
  IndustryDomain,
  LiveAIConfig,
  MobileNavTab,
  PersistedAppState,
  ServiceNowTarget,
  ToastMessage,
  UATResult,
  WorkspaceTab
} from './types';
import { DOMAIN_SAMPLES } from './data/samples';
import { generateDeterministicPackage } from './utils/demoEngine';
import {
  generateWithLiveAI,
  loadLiveAIConfig,
  saveLiveAIConfig
} from './utils/liveAI';
import {
  makeId,
  safeLocalStorageGet,
  safeLocalStorageRemove,
  safeLocalStorageSet
} from './utils/safe';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { Header } from './components/Header';
import { InputHub } from './components/InputHub';
import { GENERATION_STAGES, ProgressStepper } from './components/ProgressStepper';
import { KpiStrip } from './components/KpiStrip';
import { StoriesTab } from './components/tabs/StoriesTab';
import { ScopeTab } from './components/tabs/ScopeTab';
import { ComplianceTab } from './components/tabs/ComplianceTab';
import { UATTab } from './components/tabs/UATTab';
import { ExportModal } from './components/ExportModal';
import { LiveAISettingsModal } from './components/LiveAISettingsModal';
import { PrintExecutiveReport } from './components/PrintExecutiveReport';

const STORAGE_KEY = 'd2u_accelerator_state_v1';

const DEFAULT_STATE: PersistedAppState = {
  domain: 'Healthcare & Life Sciences (HCLS)',
  target: 'CSM / HCLS-SM',
  transcript: '',
  transcriptFileName: null,
  policyText: '',
  policyFileName: null,
  mode: 'demo',
  activeTab: 'stories',
  result: null,
  lastSavedAt: null
};

function loadInitialState(): PersistedAppState {
  const saved = safeLocalStorageGet<Partial<PersistedAppState>>(STORAGE_KEY, {});
  return {
    domain: saved.domain ?? DEFAULT_STATE.domain,
    target: saved.target ?? DEFAULT_STATE.target,
    transcript: typeof saved.transcript === 'string' ? saved.transcript : '',
    transcriptFileName:
      typeof saved.transcriptFileName === 'string' ? saved.transcriptFileName : null,
    policyText: typeof saved.policyText === 'string' ? saved.policyText : '',
    policyFileName: typeof saved.policyFileName === 'string' ? saved.policyFileName : null,
    mode: saved.mode === 'live' ? 'live' : 'demo',
    activeTab:
      saved.activeTab === 'scope' ||
      saved.activeTab === 'compliance' ||
      saved.activeTab === 'uat'
        ? saved.activeTab
        : 'stories',
    result:
      saved.result &&
      typeof saved.result === 'object' &&
      Array.isArray(saved.result.stories) &&
      Array.isArray(saved.result.uat)
        ? saved.result
        : null,
    lastSavedAt: typeof saved.lastSavedAt === 'string' ? saved.lastSavedAt : null
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function App(): React.ReactElement {
  const initialRef = useRef<PersistedAppState | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadInitialState();
  }
  const initial = initialRef.current;

  const [domain, setDomain] = useState<IndustryDomain>(initial.domain);
  const [target, setTarget] = useState<ServiceNowTarget>(initial.target);
  const [transcript, setTranscript] = useState<string>(initial.transcript);
  const [transcriptFileName, setTranscriptFileName] = useState<string | null>(
    initial.transcriptFileName
  );
  const [policyText, setPolicyText] = useState<string>(initial.policyText);
  const [policyFileName, setPolicyFileName] = useState<string | null>(initial.policyFileName);
  const [mode, setMode] = useState<EngineMode>(initial.mode);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initial.activeTab);
  const [mobileNav, setMobileNav] = useState<MobileNavTab>(
    initial.result ? 'stories' : 'inputs'
  );
  const [result, setResult] = useState<AcceleratorPackage | null>(initial.result);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(initial.lastSavedAt);

  const [aiConfig, setAiConfig] = useState<LiveAIConfig>(() => loadLiveAIConfig());
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isAISettingsOpen, setIsAISettingsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStage, setGenerationStage] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const workspaceTopRef = useRef<HTMLDivElement>(null);
  const generationRunRef = useRef(0);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist app state cleanly to localStorage
  useEffect(() => {
    const savedAt = new Date().toISOString();
    const payload: PersistedAppState = {
      domain,
      target,
      transcript,
      transcriptFileName,
      policyText,
      policyFileName,
      mode,
      activeTab,
      result,
      lastSavedAt: savedAt
    };
    if (safeLocalStorageSet(STORAGE_KEY, payload)) {
      setLastSavedAt(savedAt);
    }
  }, [domain, target, transcript, transcriptFileName, policyText, policyFileName, mode, activeTab, result]);

  // Global defensive safety listener for unhandled rejections
  useEffect(() => {
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      event.preventDefault();
      pushToast(
        'warning',
        'Recovered from background error',
        'Your current workspace state remains safely saved.'
      );
    };
    window.addEventListener('unhandledrejection', onUnhandledRejection);
    return () => window.removeEventListener('unhandledrejection', onUnhandledRejection);
  }, [pushToast]);

  const handleLoadSample = useCallback(
    (sampleDomain: IndustryDomain) => {
      const preset = DOMAIN_SAMPLES[sampleDomain];
      if (!preset) return;
      setBannerError(null);
      setDomain(preset.domain);
      setTarget(preset.target);
      setTranscript(preset.transcript);
      setTranscriptFileName(preset.transcriptFileName);
      setPolicyText(preset.policyText);
      setPolicyFileName(preset.policyFileName);
      setMobileNav('inputs');
      pushToast(
        'success',
        `Loaded ${preset.label}`,
        'Click "Generate Plan-to-Build Package" to synthesize all 4 deliverables.'
      );
    },
    [pushToast]
  );

  const handleModeChange = useCallback(
    (nextMode: EngineMode) => {
      setMode(nextMode);
      if (nextMode === 'live' && !aiConfig.apiKey.trim()) {
        setIsAISettingsOpen(true);
        pushToast(
          'info',
          'Configure Live AI API Key',
          'Optional: paste an OpenAI or Gemini key, or leave blank to auto-fallback to Demo Engine.'
        );
      } else {
        pushToast(
          'info',
          nextMode === 'live'
            ? 'Mode: Live AI (API Key)'
            : 'Mode: Demo Engine (Instant)',
          nextMode === 'live'
            ? `Using ${aiConfig.provider === 'gemini' ? 'Gemini' : 'OpenAI-compatible'} (${aiConfig.model}) with safe fallback.`
            : 'Deterministic Plan-to-Build engine runs locally with zero API key.'
        );
      }
    },
    [aiConfig, pushToast]
  );

  const handleSaveAIConfig = useCallback(
    (nextConfig: LiveAIConfig, switchToLive: boolean) => {
      setAiConfig(nextConfig);
      saveLiveAIConfig(nextConfig);
      if (switchToLive) {
        setMode('live');
      }
      setIsAISettingsOpen(false);
      pushToast(
        'success',
        switchToLive ? 'Live AI configured & enabled' : 'AI settings saved',
        'API key stored locally in your browser.'
      );
    },
    [pushToast]
  );

  const handleClearAIKey = useCallback(() => {
    const cleared: LiveAIConfig = { ...aiConfig, apiKey: '' };
    setAiConfig(cleared);
    saveLiveAIConfig(cleared);
    setMode('demo');
    setIsAISettingsOpen(false);
    pushToast(
      'info',
      'API key removed',
      'Switched back to Demo Engine (Instant).'
    );
  }, [aiConfig, pushToast]);

  const handleGenerate = useCallback(async () => {
    if (!transcript.trim() && !policyText.trim()) {
      pushToast('warning', 'Input required', 'Please upload or paste at least one document first.');
      return;
    }

    const runId = generationRunRef.current + 1;
    generationRunRef.current = runId;
    setBannerError(null);
    setIsGenerating(true);
    setGenerationStage(0);
    setMobileNav('stories');

    // Scroll right workspace cleanly into view on mobile/tablet
    window.setTimeout(() => {
      workspaceTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);

    try {
      let generatedPackage: AcceleratorPackage | null = null;
      let fallbackReason: string | null = null;

      // Start Live AI call in parallel with the smooth 2.4s staged stepper if enabled
      const livePromise =
        mode === 'live'
          ? (aiConfig.apiKey.trim()
              ? generateWithLiveAI({
                  config: aiConfig,
                  domain,
                  target,
                  transcript,
                  policyText
                })
                  .then((pkg) => ({ ok: true as const, pkg }))
                  .catch((err: unknown) => ({
                    ok: false as const,
                    error:
                      err instanceof Error ? err.message : 'Live AI request failed.'
                  }))
              : Promise.resolve({
                  ok: false as const,
                  error: 'No API key configured for Live AI mode.'
                }))
          : null;

      // Smooth 2.4-second staged progress indicator (4 stages x 600ms)
      for (let stage = 0; stage < GENERATION_STAGES.length; stage++) {
        if (generationRunRef.current !== runId) return;
        setGenerationStage(stage);
        await sleep(600);
      }

      if (livePromise) {
        const outcome = await livePromise;
        if (generationRunRef.current !== runId) return;
        if (outcome.ok) {
          generatedPackage = outcome.pkg;
        } else {
          fallbackReason = outcome.error;
        }
      }

      if (!generatedPackage) {
        generatedPackage = generateDeterministicPackage({
          domain,
          target,
          transcript,
          policyText
        });
      }

      if (generationRunRef.current !== runId) return;
      setResult(generatedPackage);
      setActiveTab('stories');
      setMobileNav('stories');

      if (fallbackReason) {
        pushToast(
          'warning',
          'Fell back to Demo Engine',
          `${fallbackReason} Generated realistic deterministic output cleanly.`
        );
      } else {
        pushToast(
          'success',
          'Plan-to-Build package ready',
          `${generatedPackage.stories.length} stories, ${generatedPackage.compliance.length} rules & ${generatedPackage.uat.length} UAT scripts generated.`
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unexpected error during analysis.';
      setBannerError(msg);
      pushToast('error', 'Generation interrupted', msg);
    } finally {
      if (generationRunRef.current === runId) {
        setIsGenerating(false);
      }
    }
  }, [transcript, policyText, mode, aiConfig, domain, target, pushToast]);

  const handleResetWorkspace = useCallback(() => {
    generationRunRef.current += 1;
    setIsGenerating(false);
    setBannerError(null);
    setTranscript('');
    setTranscriptFileName(null);
    setPolicyText('');
    setPolicyFileName(null);
    setResult(null);
    setLastSavedAt(null);
    setActiveTab('stories');
    setMobileNav('inputs');
    safeLocalStorageRemove(STORAGE_KEY);
    pushToast('info', 'Workspace cleared', 'Ready for a fresh discovery session.');
  }, [pushToast]);

  const handleComplianceToggle = useCallback(
    (ruleId: string, nextStatus: ComplianceStatus) => {
      setResult((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          compliance: prev.compliance.map((rule) =>
            rule.id === ruleId ? { ...rule, status: nextStatus } : rule
          )
        };
      });
    },
    []
  );

  const handleUatSetResult = useCallback((testId: string, nextResult: UATResult) => {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        uat: prev.uat.map((item) =>
          item.id === testId ? { ...item, result: nextResult } : item
        )
      };
    });
  }, []);

  const handleUatResetAll = useCallback(() => {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        uat: prev.uat.map((item) => ({ ...item, result: 'Pending' }))
      };
    });
    pushToast('info', 'UAT tracker reset', 'All test scripts marked Pending.');
  }, [pushToast]);

  const selectMobileNav = (nav: MobileNavTab) => {
    setMobileNav(nav);
    if (nav === 'stories') setActiveTab('stories');
    else if (nav === 'scope') setActiveTab('scope');
    else if (nav === 'uat') setActiveTab('uat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const tabCounts = result
    ? {
        stories: result.stories.length,
        scope: result.scope.ootbItems.length + result.scope.customItems.length,
        compliance: result.compliance.length,
        uat: result.uat.length
      }
    : { stories: 0, scope: 0, compliance: 0, uat: 0 };

  return (
    <ErrorBoundary scopeLabel="Discovery-to-UAT Accelerator">
      <div className="min-h-screen bg-brand-surface text-slate-900">
        {/* Top Sticky Header */}
        <Header
          mode={mode}
          hasApiKey={Boolean(aiConfig.apiKey.trim())}
          hasResult={Boolean(result)}
          onModeChange={handleModeChange}
          onOpenAISettings={() => setIsAISettingsOpen(true)}
          onLoadHospitalSample={() =>
            handleLoadSample('Healthcare & Life Sciences (HCLS)')
          }
          onOpenExport={() => setIsExportOpen(true)}
        />

        {/* Non-blocking Toasts */}
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />

        {/* Defensive Print Report (hidden on screen, shown during PDF print) */}
        {result && <PrintExecutiveReport pkg={result} />}

        {/* Main Responsive Shell */}
        <main className="no-print mb-nav-safe mx-auto max-w-[1600px] px-3 py-4 sm:px-5 sm:py-5 lg:px-6 lg:pb-8">
          {/* Global inline error banner */}
          {bannerError && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="rounded-md px-2 py-1 font-bold hover:bg-rose-100"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
            {/* LEFT PERSISTENT INPUT SIDEBAR (w-96 on lg+, tab-controlled on mobile) */}
            <aside
              aria-label="Discovery inputs and controls"
              className={`w-full shrink-0 lg:sticky lg:top-[76px] lg:block lg:max-h-[calc(100vh-92px)] lg:w-96 lg:overflow-y-auto lg:pr-1 ${
                mobileNav === 'inputs' ? 'block' : 'hidden'
              }`}
            >
              <InputHub
                domain={domain}
                target={target}
                transcript={transcript}
                transcriptFileName={transcriptFileName}
                policyText={policyText}
                policyFileName={policyFileName}
                isGenerating={isGenerating}
                lastSavedAt={lastSavedAt}
                onDomainChange={setDomain}
                onTargetChange={setTarget}
                onTranscriptChange={(text, name) => {
                  setTranscript(text);
                  if (name !== undefined) setTranscriptFileName(name);
                }}
                onPolicyChange={(text, name) => {
                  setPolicyText(text);
                  if (name !== undefined) setPolicyFileName(name);
                }}
                onLoadSample={handleLoadSample}
                onResetWorkspace={handleResetWorkspace}
                onGenerate={() => void handleGenerate()}
                onFileError={(msg) => pushToast('warning', 'File upload skipped', msg)}
              />
            </aside>

            {/* RIGHT SPACIOUS WORKSPACE */}
            <section
              ref={workspaceTopRef}
              aria-label="Plan-to-Build accelerator workspace"
              className={`min-w-0 flex-1 space-y-4 lg:block ${
                mobileNav === 'inputs' ? 'hidden' : 'block'
              }`}
            >
              {isGenerating ? (
                <div className="py-6 sm:py-12">
                  <ProgressStepper
                    activeStage={generationStage}
                    modeLabel={
                      mode === 'live' ? 'Live AI Mode (Safe Fallback)' : 'Deterministic Demo Engine'
                    }
                  />
                </div>
              ) : !result ? (
                /* Polished Empty State */
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-10">
                  <div className="mx-auto max-w-2xl text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-navy text-teal-400 shadow-sm">
                      <Sparkles className="h-6 w-6" />
                    </div>
                    <h2 className="mt-4 text-xl font-bold tracking-tight text-brand-navy sm:text-2xl">
                      Turn messy discovery notes into build-ready ServiceNow deliverables
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      Upload a client discovery transcript and compliance/SOP policy—or load the realistic Hospital Referral demo—to instantly generate SPM-ready User Stories, OOTB vs. Custom Scope Gap analysis, Compliance &amp; AI Governance controls, and interactive UAT Test Scripts.
                    </p>

                    <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
                      <button
                        type="button"
                        onClick={() =>
                          handleLoadSample('Healthcare & Life Sciences (HCLS)')
                        }
                        className="touch-target inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 sm:text-sm"
                      >
                        <Sparkles className="h-4 w-4" />
                        Load Sample Hospital Referral Demo
                      </button>
                      <button
                        type="button"
                        onClick={() => setMobileNav('inputs')}
                        className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 lg:hidden"
                      >
                        <FileInput className="h-4 w-4" />
                        Paste or Upload Documents
                      </button>
                    </div>

                    <div className="mt-8 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
                      {[
                        {
                          icon: <ClipboardList className="h-4 w-4 text-teal-600" />,
                          title: 'User Stories & Gherkin AC',
                          desc: 'Epic-grouped backlog structured for ServiceNow SPM Demand.'
                        },
                        {
                          icon: <Layers className="h-4 w-4 text-amber-600" />,
                          title: 'OOTB vs. Custom Scope Gap',
                          desc: 'Upgrade debt risk scoring with recommended mitigations.'
                        },
                        {
                          icon: <ShieldAlert className="h-4 w-4 text-rose-600" />,
                          title: 'Compliance & AI Governance',
                          desc: 'Exact policy citations mapped to ACLs and audit logs.'
                        },
                        {
                          icon: <CheckSquare className="h-4 w-4 text-teal-600" />,
                          title: 'Interactive UAT Script Pack',
                          desc: 'Live Pass/Fail toggles with AI low-confidence fallback tests.'
                        }
                      ].map((card) => (
                        <div
                          key={card.title}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                        >
                          <div className="flex items-center gap-2">
                            {card.icon}
                            <h3 className="text-xs font-bold text-brand-navy">{card.title}</h3>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                            {card.desc}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* POPULATED ACCELERATOR WORKSPACE */
                <div className="animate-fade-in-up space-y-4">
                  {/* Compact Executive Context Header */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-brand-navy px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {result.metadata.target}
                          </span>
                          <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-600/20">
                            {result.metadata.engineUsed === 'live'
                              ? `Live AI: ${result.metadata.providerLabel ?? 'API'}`
                              : 'Deterministic Demo Engine'}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {result.metadata.domain}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
                          {result.metadata.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsExportOpen(true)}
                        className="touch-target inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-brand-navy transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Export Pack</span>
                      </button>
                    </div>

                    {/* Extracted signals & stakeholders strip */}
                    {(result.metadata.extractedSignals.length > 0 ||
                      result.metadata.stakeholders.length > 0) && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                        {result.metadata.extractedSignals.slice(0, 6).map((sig) => (
                          <span
                            key={sig}
                            className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700"
                          >
                            {sig}
                          </span>
                        ))}
                        {result.metadata.stakeholders.length > 0 && (
                          <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                            <Users className="h-3 w-3" />
                            {result.metadata.stakeholders.length} stakeholders identified
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Executive KPI Summary Strip (always visible after generation) */}
                  <KpiStrip pkg={result} />

                  {/* Desktop Tabs Bar */}
                  <nav
                    aria-label="Deliverable workspace tabs"
                    className="hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-card lg:grid lg:grid-cols-4 lg:gap-1"
                  >
                    {(
                      [
                        {
                          id: 'stories',
                          label: 'User Stories',
                          icon: ClipboardList,
                          count: tabCounts.stories
                        },
                        {
                          id: 'scope',
                          label: 'OOTB vs. Custom Scope',
                          icon: Layers,
                          count: tabCounts.scope
                        },
                        {
                          id: 'compliance',
                          label: 'Compliance & AI Gov',
                          icon: ShieldAlert,
                          count: tabCounts.compliance
                        },
                        {
                          id: 'uat',
                          label: 'UAT Test Scripts',
                          icon: CheckSquare,
                          count: tabCounts.uat
                        }
                      ] as const
                    ).map((tab) => {
                      const Icon = tab.icon;
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          aria-current={active ? 'page' : undefined}
                          className={`touch-target flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? 'bg-brand-navy text-white shadow-sm'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 ${active ? 'text-teal-400' : 'text-slate-400'}`}
                          />
                          <span className="truncate">{tab.label}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                              active
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </nav>

                  {/* Mobile sub-switcher when inside Scope & Risk tab */}
                  {mobileNav === 'scope' && (
                    <div
                      role="group"
                      aria-label="Scope and compliance view switcher"
                      className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-card lg:hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveTab('scope')}
                        className={`touch-target flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition ${
                          activeTab === 'scope'
                            ? 'bg-brand-navy text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        Scope Gap ({tabCounts.scope})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('compliance')}
                        className={`touch-target flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition ${
                          activeTab === 'compliance'
                            ? 'bg-brand-navy text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Compliance ({tabCounts.compliance})
                      </button>
                    </div>
                  )}

                  {/* Mobile Export banner when inside UAT & Export tab */}
                  {mobileNav === 'uat' && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 lg:hidden">
                      <span className="text-xs font-semibold text-teal-900">
                        Export full Markdown, CSVs, or Executive PDF
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsExportOpen(true)}
                        className="touch-target inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-navy px-3 py-2 text-xs font-semibold text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Export
                      </button>
                    </div>
                  )}

                  {/* Active Tab Content wrapped in dedicated ErrorBoundary */}
                  <ErrorBoundary
                    key={activeTab}
                    scopeLabel={`Tab: ${activeTab}`}
                    onReset={() => setActiveTab('stories')}
                  >
                    {activeTab === 'stories' && (
                      <StoriesTab
                        stories={result.stories}
                        onNotify={(type, title, desc) => pushToast(type, title, desc)}
                      />
                    )}
                    {activeTab === 'scope' && <ScopeTab scope={result.scope} />}
                    {activeTab === 'compliance' && (
                      <ComplianceTab
                        rules={result.compliance}
                        onToggleStatus={handleComplianceToggle}
                      />
                    )}
                    {activeTab === 'uat' && (
                      <UATTab
                        scripts={result.uat}
                        onSetResult={handleUatSetResult}
                        onResetAll={handleUatResetAll}
                      />
                    )}
                  </ErrorBoundary>
                </div>
              )}
            </section>
          </div>
        </main>

        {/* Mobile Fixed Bottom Navigation Bar (< lg) with safe-area insets & >=44px targets */}
        <nav
          aria-label="Mobile primary navigation"
          className="no-print pb-safe fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
        >
          <div className="grid grid-cols-4 gap-0.5 px-1 pt-1">
            {(
              [
                { id: 'inputs', label: 'Inputs', icon: FileInput },
                { id: 'stories', label: 'Stories', icon: ClipboardList },
                { id: 'scope', label: 'Scope & Risk', icon: Layers },
                { id: 'uat', label: 'UAT & Export', icon: CheckSquare }
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = mobileNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectMobileNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`touch-target flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-semibold transition ${
                    active
                      ? 'bg-teal-50 text-teal-700'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Export Modal */}
        {result && (
          <ExportModal
            isOpen={isExportOpen}
            pkg={result}
            onClose={() => setIsExportOpen(false)}
            onNotify={(type, title, desc) => pushToast(type, title, desc)}
          />
        )}

        {/* Live AI Settings Modal */}
        <LiveAISettingsModal
          isOpen={isAISettingsOpen}
          config={aiConfig}
          mode={mode}
          onClose={() => setIsAISettingsOpen(false)}
          onSave={handleSaveAIConfig}
          onClearKey={handleClearAIKey}
        />
      </div>
    </ErrorBoundary>
  );
}

export default App;
