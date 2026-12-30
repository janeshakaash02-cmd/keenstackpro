import React from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { ComplianceRule, ComplianceStatus, RiskLevel } from '../../types';

interface ComplianceTabProps {
  rules: ComplianceRule[];
  onToggleStatus: (ruleId: string, nextStatus: ComplianceStatus) => void;
}

const RISK_STYLES: Record<RiskLevel, string> = {
  High: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/25',
  Medium: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25',
  Low: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20'
};

export const ComplianceTab: React.FC<ComplianceTabProps> = ({ rules, onToggleStatus }) => {
  const enforcedCount = rules.filter((r) => r.status === 'Enforced').length;
  const reviewCount = rules.length - enforcedCount;

  return (
    <div className="space-y-4">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-card">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-brand-navy">
              Compliance &amp; AI Governance Matrix
            </h2>
            <p className="text-[11px] text-slate-500">
              Click any status pill during live client workshops to mark rules reviewed &amp; enforced.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold tabular-nums">
          <span className="rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 ring-1 ring-inset ring-teal-600/20">
            {enforcedCount} Enforced
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-inset ring-amber-600/20">
            {reviewCount} Needs Review
          </span>
        </div>
      </div>

      {/* Desktop / Tablet Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card md:block print:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 w-24">Rule ID</th>
              <th className="px-4 py-3 w-64">Policy Source &amp; Exact Citation</th>
              <th className="px-4 py-3 w-28">Risk Level</th>
              <th className="px-4 py-3">Required ServiceNow Control</th>
              <th className="px-4 py-3 w-40">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {rules.map((rule) => {
              const isEnforced = rule.status === 'Enforced';
              const nextStatus: ComplianceStatus = isEnforced ? 'Needs Review' : 'Enforced';
              return (
                <tr key={rule.id} className="print-avoid-break transition hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 align-top">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-navy">
                      {rule.id}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-bold text-slate-900">{rule.source}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                      {rule.citation}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold ${RISK_STYLES[rule.riskLevel]}`}
                    >
                      {rule.riskLevel}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <p className="leading-relaxed text-slate-700">{rule.control}</p>
                    <p className="mt-1 inline-flex rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      Mechanism: {rule.servicenowMechanism}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(rule.id, nextStatus)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                        isEnforced
                          ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                          : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      }`}
                    >
                      {isEnforced ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                      )}
                      <span>{rule.status}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Cards (zero horizontal overflow) */}
      <div className="no-print space-y-3 md:hidden">
        {rules.map((rule) => {
          const isEnforced = rule.status === 'Enforced';
          const nextStatus: ComplianceStatus = isEnforced ? 'Needs Review' : 'Enforced';
          return (
            <article
              key={rule.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-card"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-navy">
                    {rule.id}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${RISK_STYLES[rule.riskLevel]}`}
                  >
                    {rule.riskLevel} Risk
                  </span>
                </div>
              </div>
              <h3 className="mt-2.5 text-xs font-bold text-slate-900">{rule.source}</h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{rule.citation}</p>
              <div className="mt-2.5 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Required ServiceNow Control
                </p>
                <p className="mt-1">{rule.control}</p>
                <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                  Mechanism: <span className="text-slate-800">{rule.servicenowMechanism}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleStatus(rule.id, nextStatus)}
                className={`touch-target mt-3 flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  isEnforced
                    ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                    : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                {isEnforced ? (
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                )}
                <span>Status: {rule.status} (Tap to Toggle)</span>
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
};
