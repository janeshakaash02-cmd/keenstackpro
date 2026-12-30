import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  X
} from 'lucide-react';
import { AcceleratorPackage } from '../types';
import {
  buildFullPackageMarkdown,
  buildUATScriptsCSV,
  buildUserStoriesCSV
} from '../utils/exporters';
import { copyToClipboard, slugifyFilename, triggerFileDownload } from '../utils/safe';

interface ExportModalProps {
  isOpen: boolean;
  pkg: AcceleratorPackage;
  onClose: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  pkg,
  onClose,
  onNotify
}) => {
  const [copiedMd, setCopiedMd] = useState(false);

  if (!isOpen) return null;

  const baseSlug = slugifyFilename(`${pkg.metadata.target}-${pkg.metadata.domain.split(' ')[0] ?? 'pack'}`);
  const passedUat = pkg.uat.filter((u) => u.result === 'Pass').length;

  const handleCopyMarkdown = async () => {
    try {
      const md = buildFullPackageMarkdown(pkg);
      const res = await copyToClipboard(md);
      if (res.ok) {
        setCopiedMd(true);
        onNotify(
          'success',
          'Copied full package as Markdown',
          'Ready to paste into Jira, Confluence, or Notion.'
        );
        window.setTimeout(() => setCopiedMd(false), 2200);
      } else {
        onNotify('error', 'Markdown copy failed', res.error);
      }
    } catch (err) {
      onNotify(
        'error',
        'Markdown generation error',
        err instanceof Error ? err.message : 'Unable to format package.'
      );
    }
  };

  const handleDownloadStoriesCsv = () => {
    try {
      const csv = buildUserStoriesCSV(pkg);
      const res = triggerFileDownload(
        csv,
        `keenstack-user-stories-${baseSlug}.csv`,
        'text/csv;charset=utf-8'
      );
      if (res.ok) {
        onNotify(
          'success',
          'Downloaded User Stories CSV',
          `${pkg.stories.length} stories exported (RFC-4180 escaped).`
        );
      } else {
        onNotify('error', 'CSV download failed', res.error);
      }
    } catch (err) {
      onNotify(
        'error',
        'CSV generation error',
        err instanceof Error ? err.message : 'Unable to export stories.'
      );
    }
  };

  const handleDownloadUatCsv = () => {
    try {
      const csv = buildUATScriptsCSV(pkg);
      const res = triggerFileDownload(
        csv,
        `keenstack-uat-scripts-${baseSlug}.csv`,
        'text/csv;charset=utf-8'
      );
      if (res.ok) {
        onNotify(
          'success',
          'Downloaded UAT Test Scripts CSV',
          `${pkg.uat.length} tests exported including live Pass/Fail status (${passedUat} passed).`
        );
      } else {
        onNotify('error', 'CSV download failed', res.error);
      }
    } catch (err) {
      onNotify(
        'error',
        'CSV generation error',
        err instanceof Error ? err.message : 'Unable to export UAT scripts.'
      );
    }
  };

  const handlePrintPdf = () => {
    onClose();
    onNotify(
      'info',
      'Opening Print / Save PDF dialog',
      'All 4 tabs are formatted cleanly for A4/Letter export.'
    );
    window.setTimeout(() => {
      try {
        window.print();
      } catch {
        onNotify('error', 'Print unavailable', 'Your browser blocked window.print().');
      }
    }, 180);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-fade-in-up w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="export-modal-title" className="text-base font-bold text-brand-navy">
              Export Plan-to-Build Pack
            </h2>
            <p className="text-xs text-slate-500">
              {pkg.metadata.target} &bull; {pkg.stories.length} Stories &bull; {pkg.uat.length} UAT Tests
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="touch-target flex items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5 p-5">
          {/* Option 1: Markdown */}
          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="touch-target flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-teal-400 hover:bg-teal-50/40"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              {copiedMd ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-brand-navy">
                {copiedMd ? 'Copied Markdown to Clipboard!' : 'Copy Full Package as Markdown'}
              </p>
              <p className="text-xs text-slate-500">
                Formatted for Jira, Confluence, or Notion with KPI table &amp; Gherkin AC.
              </p>
            </div>
            <FileText className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          {/* Option 2: Stories CSV */}
          <button
            type="button"
            onClick={handleDownloadStoriesCsv}
            className="touch-target flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-teal-400 hover:bg-teal-50/40"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-brand-navy">
                Download CSV — User Stories
              </p>
              <p className="text-xs text-slate-500">
                RFC-4180 escaped CSV ready for ServiceNow SPM Demand import ({pkg.stories.length} rows).
              </p>
            </div>
            <Download className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          {/* Option 3: UAT CSV */}
          <button
            type="button"
            onClick={handleDownloadUatCsv}
            className="touch-target flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-teal-400 hover:bg-teal-50/40"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-brand-navy">
                Download CSV — UAT Test Scripts
              </p>
              <p className="text-xs text-slate-500">
                Includes live Pass / Fail / Pending status ({passedUat}/{pkg.uat.length} Passed).
              </p>
            </div>
            <Download className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          {/* Option 4: Print / Executive PDF */}
          <button
            type="button"
            onClick={handlePrintPdf}
            className="touch-target flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-brand-navy p-3.5 text-left text-white transition hover:bg-slate-800"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-teal-300">
              <Printer className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">Print / Save Executive PDF</p>
              <p className="text-xs text-slate-300">
                Exports all 4 sections cleanly onto white A4 / Letter pages.
              </p>
            </div>
          </button>
        </div>

        <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="touch-target rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
