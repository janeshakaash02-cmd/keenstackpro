import React from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  RotateCcw,
  XCircle
} from 'lucide-react';
import { UAT_CATEGORIES, UATCategory, UATResult, UATTestScript } from '../../types';

interface UATTabProps {
  scripts: UATTestScript[];
  onSetResult: (testId: string, result: UATResult) => void;
  onResetAll: () => void;
}

const CATEGORY_META: Record<
  UATCategory,
  { icon: React.ReactNode; headerClass: string; desc: string }
> = {
  'Positive Happy Path Tests': {
    icon: <CheckCircle2 className="h-4 w-4 text-teal-600" />,
    headerClass: 'border-teal-200 bg-teal-50/70 text-teal-950',
    desc: 'Verifies core end-to-end flows succeed cleanly when inputs are valid.'
  },
  'Negative & Edge Case Tests': {
    icon: <AlertTriangle className="h-4 w-4 text-amber-600" />,
    headerClass: 'border-amber-200 bg-amber-50/70 text-amber-950',
    desc: 'Verifies missing data, duplicates, and API timeouts fail safely with audit logs.'
  },
  'AI Low-Confidence Human Fallback Tests': {
    icon: <Bot className="h-4 w-4 text-rose-600" />,
    headerClass: 'border-rose-200 bg-rose-50/70 text-rose-950',
    desc: 'Verifies degraded scans, missing DOBs, and ambiguous codes route to human review.'
  }
};

export const UATTab: React.FC<UATTabProps> = ({ scripts, onSetResult, onResetAll }) => {
  const passed = scripts.filter((s) => s.result === 'Pass').length;
  const failed = scripts.filter((s) => s.result === 'Fail').length;
  const pending = scripts.length - passed - failed;

  return (
    <div className="space-y-5">
      {/* Live Execution Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-card">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
          <span className="text-slate-700">Live UAT Tracker:</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-teal-800 ring-1 ring-inset ring-teal-600/20">
            <CheckCircle2 className="h-3 w-3" /> {passed} Pass
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-700 ring-1 ring-inset ring-rose-600/20">
            <XCircle className="h-3 w-3" /> {failed} Fail
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600 ring-1 ring-inset ring-slate-500/20">
            <Clock className="h-3 w-3" /> {pending} Pending
          </span>
        </div>
        <button
          type="button"
          onClick={onResetAll}
          disabled={pending === scripts.length}
          className="no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All to Pending
        </button>
      </div>

      {/* Grouped Sections */}
      {UAT_CATEGORIES.map((category) => {
        const items = scripts.filter((s) => s.category === category);
        if (items.length === 0) return null;
        const meta = CATEGORY_META[category];

        return (
          <section key={category} className="space-y-3">
            <div className={`rounded-xl border px-4 py-3 ${meta.headerClass}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {meta.icon}
                  <h2 className="text-sm font-bold">{category}</h2>
                </div>
                <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-bold tabular-nums">
                  {items.filter((i) => i.result === 'Pass').length}/{items.length} Passed
                </span>
              </div>
              <p className="mt-0.5 text-[11px] opacity-80">{meta.desc}</p>
            </div>

            <div className="space-y-3">
              {items.map((test) => {
                const borderAccent =
                  test.result === 'Pass'
                    ? 'border-l-4 border-l-teal-600 border-slate-200'
                    : test.result === 'Fail'
                      ? 'border-l-4 border-l-rose-600 border-slate-200'
                      : 'border-l-4 border-l-slate-300 border-slate-200';

                return (
                  <article
                    key={test.id}
                    className={`print-avoid-break rounded-xl border bg-white p-4 shadow-card transition ${borderAccent}`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-navy">
                            {test.id}
                          </span>
                          {test.linkedStoryId && (
                            <span className="rounded-md bg-teal-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-800">
                              Links: {test.linkedStoryId}
                            </span>
                          )}
                          <span className="print-only rounded-md border border-slate-300 px-2 py-0.5 text-[10px] font-bold">
                            Status: {test.result}
                          </span>
                        </div>
                        <h3 className="mt-2 text-sm font-bold text-brand-navy">{test.title}</h3>
                      </div>

                      {/* Pass / Fail / Pending Interactive Toggles */}
                      <div
                        role="group"
                        aria-label={`UAT result for ${test.id}`}
                        className="no-print grid shrink-0 grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:w-64"
                      >
                        {(['Pass', 'Fail', 'Pending'] as UATResult[]).map((opt) => {
                          const active = test.result === opt;
                          const style =
                            opt === 'Pass'
                              ? active
                                ? 'bg-teal-600 text-white shadow-sm'
                                : 'text-slate-600 hover:bg-white hover:text-teal-700'
                              : opt === 'Fail'
                                ? active
                                  ? 'bg-rose-600 text-white shadow-sm'
                                  : 'text-slate-600 hover:bg-white hover:text-rose-700'
                                : active
                                  ? 'bg-slate-700 text-white shadow-sm'
                                  : 'text-slate-600 hover:bg-white hover:text-slate-900';

                          return (
                            <button
                              key={opt}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onSetResult(test.id, opt)}
                              className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-bold transition focus:outline-none focus:ring-2 focus:ring-teal-500 ${style}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Details */}
                    <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 lg:grid-cols-2">
                      <div className="space-y-2.5 text-xs">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Preconditions
                          </p>
                          <p className="mt-1 leading-relaxed text-slate-700">
                            {test.preconditions}
                          </p>
                        </div>
                        <div className="rounded-lg border border-teal-100 bg-teal-50/50 p-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-teal-800">
                            Expected Result
                          </p>
                          <p className="mt-1 leading-relaxed text-slate-800">
                            {test.expectedResult}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-lg bg-slate-50/80 p-3 text-xs">
                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Step-by-Step Instructions
                        </p>
                        <ol className="list-decimal space-y-1.5 pl-4 leading-relaxed text-slate-700">
                          {test.steps.map((step, idx) => (
                            <li key={`${test.id}-step-${idx}`}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
