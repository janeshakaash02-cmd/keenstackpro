import React from 'react';
import { AcceleratorPackage, UAT_CATEGORIES } from '../types';
import { formatFullDateTime } from '../utils/safe';

interface PrintExecutiveReportProps {
  pkg: AcceleratorPackage;
}

export const PrintExecutiveReport: React.FC<PrintExecutiveReportProps> = ({ pkg }) => {
  const totalPoints = pkg.stories.reduce((sum, s) => sum + s.points, 0);
  const highRisk = pkg.compliance.filter((c) => c.riskLevel === 'High').length;
  const passedUat = pkg.uat.filter((u) => u.result === 'Pass').length;
  const failedUat = pkg.uat.filter((u) => u.result === 'Fail').length;
  const readiness = pkg.uat.length > 0 ? Math.round((passedUat / pkg.uat.length) * 100) : 0;

  return (
    <div className="print-only bg-white text-slate-900">
      {/* Executive Cover Header */}
      <div className="border-b-2 border-slate-900 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-teal-700">
              KeenStack &bull; ServiceNow Plan-to-Build Consulting Deliverable
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Discovery-to-UAT Accelerator Package
            </h1>
            <p className="mt-1 text-xs text-slate-600">{pkg.metadata.summary}</p>
          </div>
          <div className="text-right text-[10px] text-slate-600">
            <p>
              <strong>Domain:</strong> {pkg.metadata.domain}
            </p>
            <p>
              <strong>Target:</strong> {pkg.metadata.target}
            </p>
            <p>
              <strong>Generated:</strong> {formatFullDateTime(pkg.metadata.generatedAt)}
            </p>
            <p>
              <strong>Engine:</strong> {pkg.metadata.providerLabel ?? pkg.metadata.engineUsed}
            </p>
          </div>
        </div>

        {/* KPI row */}
        <div className="mt-4 grid grid-cols-4 gap-3">
          <div className="rounded-lg border border-slate-300 p-2.5">
            <p className="text-[9px] font-bold uppercase text-slate-500">User Stories</p>
            <p className="text-lg font-bold">
              {pkg.stories.length}{' '}
              <span className="text-xs font-semibold text-teal-700">({totalPoints} pts)</span>
            </p>
          </div>
          <div className="rounded-lg border border-slate-300 p-2.5">
            <p className="text-[9px] font-bold uppercase text-slate-500">OOTB Coverage</p>
            <p className="text-lg font-bold text-teal-700">
              {pkg.scope.ootbPercentage}%{' '}
              <span className="text-xs font-medium text-amber-700">
                / {pkg.scope.customPercentage}% Custom
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-slate-300 p-2.5">
            <p className="text-[9px] font-bold uppercase text-slate-500">Compliance Flags</p>
            <p className="text-lg font-bold text-rose-700">{highRisk} High Risk</p>
          </div>
          <div className="rounded-lg border border-slate-300 p-2.5">
            <p className="text-[9px] font-bold uppercase text-slate-500">UAT Readiness</p>
            <p className="text-lg font-bold">
              {readiness}%{' '}
              <span className="text-[10px] font-medium text-slate-600">
                ({passedUat}P / {failedUat}F)
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Section 1: User Stories */}
      <section className="mt-5">
        <h2 className="border-b border-slate-300 pb-1 text-base font-bold text-slate-900">
          1. ServiceNow User Stories (SPM Demand Ready)
        </h2>
        <div className="mt-3 space-y-2.5">
          {pkg.stories.map((story) => (
            <div
              key={story.id}
              className="print-avoid-break rounded-lg border border-slate-300 p-3"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                <span>
                  {story.id} &mdash; {story.title}
                </span>
                <span className="text-slate-600">
                  {story.epic} | {story.priority} | {story.points} pts
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-800">
                <strong>As a</strong> {story.role}, <strong>I want</strong> to {story.action},{' '}
                <strong>so that</strong> {story.outcome}.
              </p>
              <div className="mt-1.5 space-y-1 border-t border-slate-200 pt-1.5 text-[10px] text-slate-700">
                {story.acceptanceCriteria.map((ac, idx) => (
                  <p key={idx}>
                    <strong>GIVEN</strong> {ac.given} <strong>WHEN</strong> {ac.when}{' '}
                    <strong>THEN</strong> {ac.then}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Scope Gap */}
      <section className="print-break-before mt-5">
        <h2 className="border-b border-slate-300 pb-1 text-base font-bold text-slate-900">
          2. OOTB vs. Custom Scope Gap Analysis ({pkg.scope.ootbPercentage}% OOTB /{' '}
          {pkg.scope.customPercentage}% Custom)
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <h3 className="mb-2 text-xs font-bold text-teal-800">
              Covered by OOTB / Store App ({pkg.scope.ootbItems.length})
            </h3>
            <div className="space-y-2">
              {pkg.scope.ootbItems.map((item) => (
                <div
                  key={item.id}
                  className="print-avoid-break rounded border border-teal-200 bg-teal-50/40 p-2 text-[10px]"
                >
                  <p className="font-bold">
                    {item.id} &mdash; {item.requirement} ({item.effort})
                  </p>
                  <p className="text-slate-700">
                    {item.storeApp}: {item.capability}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-xs font-bold text-amber-800">
              Requires Custom Flow Designer / Integration ({pkg.scope.customItems.length})
            </h3>
            <div className="space-y-2">
              {pkg.scope.customItems.map((gap) => (
                <div
                  key={gap.id}
                  className="print-avoid-break rounded border border-amber-200 bg-amber-50/40 p-2 text-[10px]"
                >
                  <p className="font-bold">
                    {gap.id} &mdash; {gap.requirement} [Risk: {gap.upgradeDebtRisk} |{' '}
                    {gap.estimatedSprints}]
                  </p>
                  <p className="text-slate-700">Approach: {gap.buildApproach}</p>
                  <p className="text-slate-700">Mitigation: {gap.mitigation}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Compliance Matrix */}
      <section className="mt-6">
        <h2 className="border-b border-slate-300 pb-1 text-base font-bold text-slate-900">
          3. Compliance &amp; AI Governance Matrix
        </h2>
        <table className="mt-2 w-full border-collapse text-[10px]">
          <thead>
            <tr className="bg-slate-100 text-left">
              <th className="border border-slate-300 px-2 py-1.5">Rule ID</th>
              <th className="border border-slate-300 px-2 py-1.5">Policy Source &amp; Citation</th>
              <th className="border border-slate-300 px-2 py-1.5">Risk</th>
              <th className="border border-slate-300 px-2 py-1.5">Required Control</th>
              <th className="border border-slate-300 px-2 py-1.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {pkg.compliance.map((r) => (
              <tr key={r.id} className="print-avoid-break">
                <td className="border border-slate-300 px-2 py-1.5 font-mono font-bold">{r.id}</td>
                <td className="border border-slate-300 px-2 py-1.5">
                  <strong>{r.source}</strong>
                  <div>{r.citation}</div>
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-bold">{r.riskLevel}</td>
                <td className="border border-slate-300 px-2 py-1.5">
                  {r.control} ({r.servicenowMechanism})
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-bold">{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Section 4: UAT Test Script Pack */}
      <section className="print-break-before mt-5">
        <h2 className="border-b border-slate-300 pb-1 text-base font-bold text-slate-900">
          4. Interactive UAT Test Script Pack
        </h2>
        {UAT_CATEGORIES.map((category) => {
          const items = pkg.uat.filter((u) => u.category === category);
          if (items.length === 0) return null;
          return (
            <div key={category} className="mt-3">
              <h3 className="mb-1.5 text-xs font-bold text-slate-800">{category}</h3>
              <div className="space-y-2">
                {items.map((t) => (
                  <div
                    key={t.id}
                    className="print-avoid-break rounded border border-slate-300 p-2.5 text-[10px]"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        {t.id} &mdash; {t.title}
                      </span>
                      <span>Result: [{t.result}]</span>
                    </div>
                    <p className="mt-1 text-slate-700">
                      <strong>Preconditions:</strong> {t.preconditions}
                    </p>
                    <ol className="mt-1 list-decimal pl-4 text-slate-700">
                      {t.steps.map((st, idx) => (
                        <li key={idx}>{st}</li>
                      ))}
                    </ol>
                    <p className="mt-1 text-slate-800">
                      <strong>Expected:</strong> {t.expectedResult}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
