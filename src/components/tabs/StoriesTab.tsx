import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Info,
  Search,
  X
} from 'lucide-react';
import { EPICS, EpicName, PriorityLevel, UserStory } from '../../types';
import { formatSingleStoryMarkdown } from '../../utils/exporters';
import { copyToClipboard } from '../../utils/safe';

interface StoriesTabProps {
  stories: UserStory[];
  onNotify: (type: 'success' | 'error', title: string, description?: string) => void;
}

const PRIORITY_STYLES: Record<PriorityLevel, string> = {
  High: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20',
  Medium: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20',
  Low: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20'
};

const EPIC_STYLES: Record<EpicName, string> = {
  'Intake & Triage': 'bg-teal-50 text-teal-800 border-teal-200',
  'Compliance & Routing': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Integration & Sync': 'bg-slate-100 text-slate-800 border-slate-200'
};

export const StoriesTab: React.FC<StoriesTabProps> = ({ stories, onNotify }) => {
  const [selectedEpic, setSelectedEpic] = useState<'All' | EpicName>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (stories[0]) initial[stories[0].id] = true;
    return initial;
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stories.filter((s) => {
      const matchesEpic = selectedEpic === 'All' || s.epic === selectedEpic;
      if (!matchesEpic) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.action.toLowerCase().includes(q) ||
        s.outcome.toLowerCase().includes(q) ||
        s.servicenowModule.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [stories, selectedEpic, searchQuery]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const allOpen = filteredStories.every((s) => expandedIds[s.id]);
    const next: Record<string, boolean> = { ...expandedIds };
    filteredStories.forEach((s) => {
      next[s.id] = !allOpen;
    });
    setExpandedIds(next);
  };

  const handleCopyStory = async (story: UserStory) => {
    const res = await copyToClipboard(formatSingleStoryMarkdown(story));
    if (res.ok) {
      setCopiedId(story.id);
      onNotify('success', `Copied ${story.id}`, 'Story & Gherkin AC copied as Markdown.');
      window.setTimeout(() => {
        setCopiedId((current) => (current === story.id ? null : current));
      }, 2000);
    } else {
      onNotify('error', 'Copy failed', res.error);
    }
  };

  const allVisibleExpanded =
    filteredStories.length > 0 && filteredStories.every((s) => expandedIds[s.id]);

  return (
    <div className="space-y-4">
      {/* Callout Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-3 text-xs text-teal-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
        <p className="font-medium">
          Structured to feed directly into ServiceNow SPM Demand &amp; Project/Resource Estimation.
        </p>
      </div>

      {/* Filters & Search */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter stories by epic">
          {(['All', ...EPICS] as const).map((epic) => {
            const count =
              epic === 'All'
                ? stories.length
                : stories.filter((s) => s.epic === epic).length;
            const active = selectedEpic === epic;
            return (
              <button
                key={epic}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedEpic(epic)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-brand-navy bg-brand-navy text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{epic}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search stories, roles, modules..."
              aria-label="Search user stories"
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={expandAll}
            disabled={filteredStories.length === 0}
            className="min-h-[40px] shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40"
          >
            {allVisibleExpanded ? 'Collapse All' : 'Expand All'}
          </button>
        </div>
      </div>

      {/* Story List */}
      {filteredStories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
          <p className="text-sm font-semibold text-slate-800">No stories match your filter</p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your search or selecting &ldquo;All&rdquo; epics.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedEpic('All');
              setSearchQuery('');
            }}
            className="touch-target mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredStories.map((story) => {
            const isExpanded = Boolean(expandedIds[story.id]);
            const isCopied = copiedId === story.id;
            return (
              <article
                key={story.id}
                className="print-avoid-break rounded-xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-brand-navy bg-slate-100 px-2 py-0.5 rounded-md">
                      {story.id}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${EPIC_STYLES[story.epic]}`}
                    >
                      {story.epic}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLES[story.priority]}`}
                    >
                      {story.priority}
                    </span>
                    <span className="rounded-md bg-teal-600/10 px-2 py-0.5 text-[11px] font-bold text-teal-800 tabular-nums">
                      {story.points} pts
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyStory(story)}
                    className={`no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      isCopied
                        ? 'border-teal-300 bg-teal-50 text-teal-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                    aria-label={`Copy user story ${story.id}`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <h3 className="mt-2.5 text-sm font-bold text-brand-navy">{story.title}</h3>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
                  <span className="font-semibold text-brand-navy">As a</span>{' '}
                  <span className="font-medium text-slate-900">{story.role}</span>,{' '}
                  <span className="font-semibold text-brand-navy">I want</span> to {story.action},{' '}
                  <span className="font-semibold text-brand-navy">so that</span> {story.outcome}.
                </p>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-500">
                      Module: <span className="text-slate-700">{story.servicenowModule}</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleExpand(story.id)}
                    aria-expanded={isExpanded}
                    className="no-print inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-teal-700 transition hover:bg-teal-50"
                  >
                    <span>
                      Acceptance Criteria ({story.acceptanceCriteria.length})
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Gherkin Acceptance Criteria */}
                <div className={`${isExpanded ? 'block' : 'hidden print:block'} mt-3 border-t border-slate-100 pt-3`}>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Acceptance Criteria (Gherkin)
                  </p>
                  <div className="space-y-2">
                    {story.acceptanceCriteria.map((ac, idx) => (
                      <div
                        key={`${story.id}-ac-${idx}`}
                        className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 text-xs leading-relaxed text-slate-700"
                      >
                        <p>
                          <span className="font-mono text-[11px] font-bold text-teal-700">
                            GIVEN
                          </span>{' '}
                          {ac.given}
                        </p>
                        <p className="mt-1">
                          <span className="font-mono text-[11px] font-bold text-amber-700">
                            WHEN
                          </span>{' '}
                          {ac.when}
                        </p>
                        <p className="mt-1">
                          <span className="font-mono text-[11px] font-bold text-brand-navy">
                            THEN
                          </span>{' '}
                          {ac.then}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
