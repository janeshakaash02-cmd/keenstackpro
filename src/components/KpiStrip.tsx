import React from 'react';
import { CheckSquare, ClipboardList, Layers, ShieldAlert } from 'lucide-react';
import { AcceleratorPackage } from '../types';

interface KpiStripProps {
  pkg: AcceleratorPackage;
}

export const KpiStrip: React.FC<KpiStripProps> = ({ pkg }) => {
  const totalStories = pkg.stories.length;
  const totalPoints = pkg.stories.reduce((acc, s) => acc + (Number(s.points) || 0), 0);
  const highRiskFlags = pkg.compliance.filter((c) => c.riskLevel === 'High').length;
  const needsReviewFlags = pkg.compliance.filter((c) => c.status === 'Needs Review').length;

  const totalUat = pkg.uat.length;
  const passedUat = pkg.uat.filter((u) => u.result === 'Pass').length;
  const failedUat = pkg.uat.filter((u) => u.result === 'Fail').length;
  const pendingUat = totalUat - passedUat - failedUat;
  const readinessPct = totalUat > 0 ? Math.round((passedUat / totalUat) * 100) : 0;

  return (
    <section aria-label="Executive KPI summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {/* KPI 1: Total User Stories */}
      <div className="print-avoid-break rounded-xl border border-slate-200 bg-white p-3.5 shadow-card sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total User Stories
          </span>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <ClipboardList className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-brand-navy tabular-nums">
            {totalStories}
          </span>
          <span className="text-xs font-semibold text-teal-700 tabular-nums">
            {totalPoints} pts
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">SPM Demand backlog ready</p>
      </div>

      {/* KPI 2: OOTB Coverage % */}
      <div className="print-avoid-break rounded-xl border border-slate-200 bg-white p-3.5 shadow-card sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            OOTB Coverage
          </span>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <Layers className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-2xl font-bold tracking-tight text-teal-700 tabular-nums">
            {pkg.scope.ootbPercentage}%
          </span>
          <span className="text-[11px] font-medium text-amber-700 tabular-nums">
            / {pkg.scope.customPercentage}% Custom
          </span>
        </div>
        <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
          <div
            className="h-full bg-teal-600 transition-all duration-500"
            style={{ width: `${pkg.scope.ootbPercentage}%` }}
          />
          <div
            className="h-full bg-amber-500 transition-all duration-500"
            style={{ width: `${pkg.scope.customPercentage}%` }}
          />
        </div>
      </div>

      {/* KPI 3: Compliance Flags */}
      <div className="print-avoid-break rounded-xl border border-slate-200 bg-white p-3.5 shadow-card sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Compliance Flags
          </span>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <ShieldAlert className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-rose-600 tabular-nums">
            {highRiskFlags}
          </span>
          <span className="text-[11px] font-medium text-slate-600">High Risk</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          {needsReviewFlags === 0
            ? 'All rules verified & enforced'
            : `${needsReviewFlags} rule${needsReviewFlags === 1 ? '' : 's'} pending review`}
        </p>
      </div>

      {/* KPI 4: Live UAT Readiness */}
      <div className="print-avoid-break rounded-xl border border-slate-200 bg-white p-3.5 shadow-card sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            UAT Readiness
          </span>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <CheckSquare className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span
            className={`text-2xl font-bold tracking-tight tabular-nums ${
              failedUat > 0 ? 'text-rose-600' : readinessPct === 100 ? 'text-teal-700' : 'text-brand-navy'
            }`}
          >
            {readinessPct}%
          </span>
          <span className="truncate text-[10px] font-medium text-slate-500 tabular-nums">
            {passedUat}P · {failedUat}F · {pendingUat}–
          </span>
        </div>
        <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-teal-600 transition-all duration-300"
            style={{ width: `${totalUat > 0 ? (passedUat / totalUat) * 100 : 0}%` }}
          />
          <div
            className="h-full bg-rose-500 transition-all duration-300"
            style={{ width: `${totalUat > 0 ? (failedUat / totalUat) * 100 : 0}%` }}
          />
        </div>
      </div>
    </section>
  );
};
