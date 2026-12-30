import React from 'react';
import {
  Download,
  KeyRound,
  Settings,
  Sparkles,
  Zap
} from 'lucide-react';
import { EngineMode } from '../types';

interface HeaderProps {
  mode: EngineMode;
  hasApiKey: boolean;
  hasResult: boolean;
  onModeChange: (mode: EngineMode) => void;
  onOpenAISettings: () => void;
  onLoadHospitalSample: () => void;
  onOpenExport: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  mode,
  hasApiKey,
  hasResult,
  onModeChange,
  onOpenAISettings,
  onLoadHospitalSample,
  onOpenExport
}) => {
  return (
    <header className="no-print pt-safe sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-5 lg:px-6">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-navy shadow-sm sm:h-10 sm:w-10">
            <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
              <path d="M7 13L18 7L29 13L18 19L7 13Z" fill="#0D9488" />
              <path
                d="M7 19L18 25L29 19"
                stroke="#14B8A6"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M7 24.5L18 30.5L29 24.5"
                stroke="#F8FAFC"
                strokeOpacity="0.92"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold tracking-tight text-brand-navy sm:text-base">
                Discovery-to-UAT Accelerator
              </h1>
              <span className="hidden rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 md:inline-flex">
                KeenStack
              </span>
            </div>
            <p className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
              ServiceNow Plan-to-Build Copilot
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {/* Mode Toggle */}
          <div
            role="group"
            aria-label="Analysis engine mode"
            className="hidden items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 xl:inline-flex"
          >
            <button
              type="button"
              onClick={() => onModeChange('demo')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${
                mode === 'demo'
                  ? 'bg-white text-brand-navy shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Zap className="h-3.5 w-3.5 text-teal-600" />
              Mode: Demo Engine (Instant)
            </button>
            <button
              type="button"
              onClick={() => onModeChange('live')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${
                mode === 'live'
                  ? 'bg-white text-brand-navy shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KeyRound className={`h-3.5 w-3.5 ${hasApiKey ? 'text-teal-600' : 'text-amber-600'}`} />
              Mode: Live AI (API Key)
            </button>
          </div>

          {/* Compact Mode Toggle for tablet/mobile */}
          <button
            type="button"
            onClick={() => onModeChange(mode === 'demo' ? 'live' : 'demo')}
            title="Switch between Demo Engine and Live AI mode"
            className={`touch-target inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition xl:hidden ${
              mode === 'live'
                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {mode === 'demo' ? (
              <>
                <Zap className="h-3.5 w-3.5 text-teal-600" />
                <span>Demo</span>
              </>
            ) : (
              <>
                <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                <span>Live AI</span>
              </>
            )}
          </button>

          {/* AI Settings gear */}
          <button
            type="button"
            onClick={onOpenAISettings}
            aria-label="Configure Live AI API settings"
            title="Live AI API Settings"
            className="touch-target inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <Settings className="h-4 w-4" />
          </button>

          {/* Load Sample Hospital Referral Demo */}
          <button
            type="button"
            onClick={onLoadHospitalSample}
            className="touch-target hidden items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 focus:outline-none focus:ring-2 focus:ring-teal-500 md:inline-flex"
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            <span>Load Sample Hospital Referral Demo</span>
          </button>

          {/* Export Pack */}
          <button
            type="button"
            onClick={onOpenExport}
            disabled={!hasResult}
            className="touch-target inline-flex items-center gap-1.5 rounded-lg bg-brand-navy px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:cursor-not-allowed disabled:opacity-45 sm:px-3.5"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export Pack</span>
            <span className="sm:hidden">Export</span>
          </button>
        </div>
      </div>
    </header>
  );
};
