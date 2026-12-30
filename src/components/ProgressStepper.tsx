import React from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

export const GENERATION_STAGES = [
  'Parsing discovery transcript & stakeholders...',
  'Cross-referencing policy & compliance clauses...',
  'Mapping OOTB Store apps vs. custom Flow Designer gaps...',
  'Generating ServiceNow User Stories & UAT test suite...'
];

interface ProgressStepperProps {
  activeStage: number; // 0..3
  modeLabel: string;
}

export const ProgressStepper: React.FC<ProgressStepperProps> = ({ activeStage, modeLabel }) => {
  const progressPct = Math.min(100, Math.round(((activeStage + 1) / GENERATION_STAGES.length) * 100));

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-inset ring-teal-600/20">
            <Loader2 className="h-3 w-3 animate-spin" />
            {modeLabel}
          </span>
          <h2 className="mt-2 text-lg font-bold tracking-tight text-brand-navy">
            Building Plan-to-Build Package
          </h2>
        </div>
        <span className="text-sm font-bold tabular-nums text-teal-600">{progressPct}%</span>
      </div>

      {/* Progress Track */}
      <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-teal-600 to-teal-400 transition-all duration-500 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <ol className="space-y-3">
        {GENERATION_STAGES.map((stage, idx) => {
          const isComplete = idx < activeStage;
          const isCurrent = idx === activeStage;
          return (
            <li
              key={stage}
              className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-xs font-medium transition-all ${
                isComplete
                  ? 'border-teal-200 bg-teal-50/70 text-teal-900'
                  : isCurrent
                    ? 'border-slate-300 bg-slate-50 text-slate-900 shadow-sm'
                    : 'border-slate-100 bg-white text-slate-400'
              }`}
            >
              <div className="shrink-0">
                {isComplete ? (
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                ) : isCurrent ? (
                  <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                ) : (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-[9px] font-semibold">
                    {idx + 1}
                  </span>
                )}
              </div>
              <span className="flex-1">{stage}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
