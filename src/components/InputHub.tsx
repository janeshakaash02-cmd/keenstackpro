import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  X
} from 'lucide-react';
import {
  INDUSTRY_DOMAINS,
  IndustryDomain,
  SERVICENOW_TARGETS,
  ServiceNowTarget
} from '../types';
import { DOMAIN_SAMPLES } from '../data/samples';
import { countWords, formatShortTime, readTextDocument } from '../utils/safe';

interface DocumentCardProps {
  id: string;
  label: string;
  helper: string;
  icon: React.ReactNode;
  value: string;
  fileName: string | null;
  placeholder: string;
  onChange: (text: string, fileName?: string | null) => void;
  onError: (msg: string) => void;
}

const DocumentCard: React.FC<DocumentCardProps> = ({
  id,
  label,
  helper,
  icon,
  value,
  fileName,
  placeholder,
  onChange,
  onError
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const words = countWords(value);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file) return;
    setInlineError(null);
    const result = await readTextDocument(file);
    if (!result.ok) {
      const msg = result.error ?? 'Unsupported file format.';
      setInlineError(msg);
      onError(msg);
      return;
    }
    onChange(result.text ?? '', result.fileName ?? file.name);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleFiles(e.dataTransfer.files);
      }}
      className={`rounded-xl border bg-white p-3.5 shadow-card transition ${
        isDragging
          ? 'border-teal-500 ring-2 ring-teal-500/20'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            {icon}
          </div>
          <div className="min-w-0">
            <label htmlFor={id} className="block truncate text-xs font-semibold text-slate-900">
              {label}
            </label>
            <p className="truncate text-[10px] text-slate-500">{helper}</p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
            words > 0
              ? 'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/20'
              : 'bg-slate-100 text-slate-500'
          }`}
        >
          {words} {words === 1 ? 'word' : 'words'}
        </span>
      </div>

      {/* Upload row */}
      <div className="mb-2 flex items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept=".txt,.md,.markdown,.csv,.log,text/plain,text/markdown,text/csv"
          className="hidden"
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:border-teal-400 hover:bg-teal-50/50 hover:text-teal-700"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Upload .txt / .md / .csv or drag & drop</span>
        </button>
        {value.trim().length > 0 && (
          <button
            type="button"
            onClick={() => {
              setInlineError(null);
              onChange('', null);
            }}
            aria-label={`Clear ${label}`}
            title="Clear text"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {fileName && (
        <div className="mb-2 flex items-center gap-1.5 rounded-md bg-teal-50/80 px-2 py-1 text-[10px] font-medium text-teal-800">
          <CheckCircle2 className="h-3 w-3 shrink-0 text-teal-600" />
          <span className="truncate">Loaded: {fileName}</span>
        </div>
      )}

      {inlineError && (
        <div
          role="alert"
          className="mb-2 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-snug text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="flex-1">{inlineError}</span>
          <button
            type="button"
            onClick={() => setInlineError(null)}
            aria-label="Dismiss error"
            className="text-amber-600 hover:text-amber-900"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      <textarea
        id={id}
        rows={5}
        value={value}
        onChange={(e) => {
          setInlineError(null);
          onChange(e.target.value, fileName);
        }}
        placeholder={placeholder}
        className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
      />
    </div>
  );
};

interface InputHubProps {
  domain: IndustryDomain;
  target: ServiceNowTarget;
  transcript: string;
  transcriptFileName: string | null;
  policyText: string;
  policyFileName: string | null;
  isGenerating: boolean;
  lastSavedAt: string | null;
  onDomainChange: (d: IndustryDomain) => void;
  onTargetChange: (t: ServiceNowTarget) => void;
  onTranscriptChange: (text: string, fileName?: string | null) => void;
  onPolicyChange: (text: string, fileName?: string | null) => void;
  onLoadSample: (domain: IndustryDomain) => void;
  onResetWorkspace: () => void;
  onGenerate: () => void;
  onFileError: (msg: string) => void;
}

export const InputHub: React.FC<InputHubProps> = ({
  domain,
  target,
  transcript,
  transcriptFileName,
  policyText,
  policyFileName,
  isGenerating,
  lastSavedAt,
  onDomainChange,
  onTargetChange,
  onTranscriptChange,
  onPolicyChange,
  onLoadSample,
  onResetWorkspace,
  onGenerate,
  onFileError
}) => {
  const canGenerate =
    (transcript.trim().length > 0 || policyText.trim().length > 0) && !isGenerating;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Mobile / Quick Sample Loader Card */}
      <div className="rounded-xl border border-teal-200 bg-gradient-to-br from-teal-50 via-white to-slate-50 p-3.5 shadow-card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-slate-900">Quick-Start Consulting Presets</p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Load realistic transcripts & policy clauses in one click.
            </p>
          </div>
          <Sparkles className="h-4 w-4 shrink-0 text-teal-600" />
        </div>
        <button
          type="button"
          onClick={() => onLoadSample('Healthcare & Life Sciences (HCLS)')}
          className="touch-target mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Load Sample Hospital Referral Demo
        </button>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {(['Public Sector / Government (PSDS)', 'Enterprise IT (ITSM/ITOM)'] as IndustryDomain[]).map(
            (d) => (
              <button
                key={d}
                type="button"
                onClick={() => onLoadSample(d)}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
              >
                {DOMAIN_SAMPLES[d].label.replace(' (PSDS)', '').replace(' (ITSM)', '')}
              </button>
            )
          )}
        </div>
      </div>

      {/* Domain & ServiceNow Target Selectors */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-card">
        <div className="grid grid-cols-1 gap-3">
          <div>
            <label
              htmlFor="industry-domain"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              Industry Domain
            </label>
            <select
              id="industry-domain"
              value={domain}
              onChange={(e) => onDomainChange(e.target.value as IndustryDomain)}
              className="touch-target w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            >
              {INDUSTRY_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="servicenow-target"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              ServiceNow Target
            </label>
            <select
              id="servicenow-target"
              value={target}
              onChange={(e) => onTargetChange(e.target.value as ServiceNowTarget)}
              className="touch-target w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            >
              {SERVICENOW_TARGETS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Card 1: Discovery Transcript */}
      <DocumentCard
        id="discovery-transcript"
        label="Client Discovery Call Transcript"
        helper="Workshop notes, pain points, systems & SLA goals"
        icon={<FileText className="h-4 w-4 text-teal-600" />}
        value={transcript}
        fileName={transcriptFileName}
        placeholder="Paste client discovery transcript here or upload a .txt / .md / .csv file..."
        onChange={onTranscriptChange}
        onError={onFileError}
      />

      {/* Card 2: Compliance / Policy */}
      <DocumentCard
        id="compliance-policy"
        label="Compliance / SOP / Policy Document"
        helper="Regulatory clauses, RBAC rules & AI guardrails"
        icon={<ShieldCheck className="h-4 w-4 text-amber-600" />}
        value={policyText}
        fileName={policyFileName}
        placeholder="Paste compliance SOP, HIPAA/CMS/FOIA/SOX excerpts here or upload a .txt / .md file..."
        onChange={onPolicyChange}
        onError={onFileError}
      />

      {/* Primary Generate CTA */}
      <button
        type="button"
        disabled={!canGenerate}
        onClick={onGenerate}
        className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-brand-navy px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
      >
        {isGenerating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-teal-400" />
            <span>Synthesizing Package...</span>
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4 text-teal-400" />
            <span>Generate Plan-to-Build Package</span>
          </>
        )}
      </button>

      {/* Footer status & reset */}
      <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
        <span>
          {lastSavedAt
            ? `Auto-saved locally at ${formatShortTime(lastSavedAt)}`
            : 'State persists locally in browser'}
        </span>
        <button
          type="button"
          onClick={onResetWorkspace}
          className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800"
        >
          <RotateCcw className="h-3 w-3" />
          Clear
        </button>
      </div>
    </div>
  );
};
