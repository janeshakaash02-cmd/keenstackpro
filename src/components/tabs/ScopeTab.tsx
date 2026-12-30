import React from 'react';
import { CheckCircle2, Layers, Wrench } from 'lucide-react';
import { RiskLevel, ScopeGapAnalysis } from '../../types';

interface ScopeTabProps {
  scope: ScopeGapAnalysis;
}

const RISK_BADGE: Record<RiskLevel, string> = {
  Low: 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600/20',
  Medium: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20',
  High: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20'
};

export const ScopeTab: React.FC<ScopeTabProps> = ({ scope }) => {
  return (
    <div className="space-y-4">
      {/* Ratio visual bar */}
      <div className="print-avoid-break rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-brand-navy">
              OOTB Configuration vs. Custom Extension Ratio
            </h2>
            <p className="text-xs text-slate-500">
              Prioritizes ServiceNow Store &amp; standard platform capabilities to minimize upgrade debt.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-teal-700">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
              {scope.ootbPercentage}% OOTB ({scope.ootbItems.length})
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              {scope.customPercentage}% Custom ({scope.customItems.length})
            </span>
          </div>
        </div>
        <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-teal-600 transition-all duration-500"
            style={{ width: `${scope.ootbPercentage}%` }}
          />
          <div
            className="h-full bg-amber-500 transition-all duration-500"
            style={{ width: `${scope.customPercentage}%` }}
          />
        </div>
      </div>

      {/* Side-by-side comparison grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* LEFT: OOTB / Store App */}
        <section className="flex flex-col rounded-2xl border border-teal-200 bg-white shadow-card overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-teal-100 bg-teal-50/80 px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-teal-950">
                  Covered by OOTB / Store App
                </h3>
                <p className="text-[11px] font-medium text-teal-800/80">
                  Standard configuration &bull; Zero upgrade debt
                </p>
              </div>
            </div>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-teal-700 ring-1 ring-inset ring-teal-200 tabular-nums">
              {scope.ootbItems.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100 p-2 sm:p-3">
            {scope.ootbItems.map((item) => (
              <div
                key={item.id}
                className="print-avoid-break rounded-xl p-3 transition hover:bg-teal-50/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
                    <span className="font-mono text-[11px] font-bold text-teal-700">
                      {item.id}
                    </span>
                  </div>
                  <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-600/20">
                    {item.effort}
                  </span>
                </div>
                <h4 className="mt-1.5 text-xs font-bold text-slate-900 sm:text-[13px]">
                  {item.requirement}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  <span className="font-semibold text-slate-800">{item.storeApp}:</span>{' '}
                  {item.capability}
                </p>
                <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-600">
                  {item.notes}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* RIGHT: Custom Flow Designer / Integration */}
        <section className="flex flex-col rounded-2xl border border-amber-200 bg-white shadow-card overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-amber-100 bg-amber-50/80 px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white">
                <Wrench className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-950">
                  Requires Custom Flow Designer / Integration
                </h3>
                <p className="text-[11px] font-medium text-amber-800/80">
                  Targeted extensions with upgrade-safe mitigations
                </p>
              </div>
            </div>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-amber-800 ring-1 ring-inset ring-amber-200 tabular-nums">
              {scope.customItems.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100 p-2 sm:p-3">
            {scope.customItems.map((gap) => (
              <div
                key={gap.id}
                className="print-avoid-break rounded-xl p-3 transition hover:bg-amber-50/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-amber-800">
                      {gap.id}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      Est. {gap.estimatedSprints}
                    </span>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${RISK_BADGE[gap.upgradeDebtRisk]}`}
                  >
                    Upgrade Debt Risk: {gap.upgradeDebtRisk}
                  </span>
                </div>
                <h4 className="mt-1.5 text-xs font-bold text-slate-900 sm:text-[13px]">
                  {gap.requirement}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {gap.gapSummary}
                </p>
                <div className="mt-2 space-y-1.5 rounded-lg border border-amber-100 bg-amber-50/50 p-2.5 text-[11px] leading-relaxed">
                  <p className="text-slate-700">
                    <span className="font-semibold text-slate-900">Approach:</span>{' '}
                    {gap.buildApproach}
                  </p>
                  <p className="text-slate-700">
                    <span className="font-semibold text-teal-800">Mitigation:</span>{' '}
                    {gap.mitigation}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
