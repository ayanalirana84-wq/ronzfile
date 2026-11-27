import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, PieChart } from 'lucide-react';
import type { FileCategory, FileTypeGroup, VaultFile } from '../types/files';
import { calculateUsageBreakdown, formatBytes } from '../utils/fileUtils';

interface UsageChartProps {
  files: VaultFile[];
  activeCategory?: FileCategory;
  onSelectCategory?: (category: FileCategory) => void;
}

const GROUP_COLORS: Record<FileTypeGroup, { stroke: string; bg: string }> = {
  documents: { stroke: '#10B981', bg: 'bg-emerald-500' },
  images: { stroke: '#2563EB', bg: 'bg-blue-600' },
  media: { stroke: '#D97706', bg: 'bg-amber-600' },
  archives: { stroke: '#64748B', bg: 'bg-slate-500' },
  other: { stroke: '#94A3B8', bg: 'bg-slate-400' },
};

const FILTERABLE_GROUPS = new Set<FileTypeGroup>(['documents', 'images', 'media', 'archives']);

export function UsageChart({ files, activeCategory, onSelectCategory }: UsageChartProps) {
  const [expanded, setExpanded] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem('ronzfile_usage_chart_open') !== '0';
  });

  useEffect(() => {
    window.localStorage.setItem('ronzfile_usage_chart_open', expanded ? '1' : '0');
  }, [expanded]);

  const breakdown = useMemo(() => calculateUsageBreakdown(files), [files]);

  const radius = 36;
  const circumference = 2 * Math.PI * radius;

  const donutSegments = useMemo(() => {
    if (breakdown.totalBytes <= 0) return [];
    let accumulated = 0;
    return breakdown.items.map((item) => {
      const fraction = item.bytes / breakdown.totalBytes;
      const dashLength = fraction * circumference;
      const dashOffset = -accumulated * circumference;
      accumulated += fraction;
      return {
        ...item,
        dashLength,
        dashOffset,
      };
    });
  }, [breakdown, circumference]);

  return (
    <section
      aria-label="Storage usage chart"
      className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <PieChart className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Storage Usage
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap dark:text-slate-400">
            {formatBytes(breakdown.totalBytes)} · {breakdown.totalCount}{' '}
            {breakdown.totalCount === 1 ? 'file' : 'files'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Collapse usage chart' : 'Expand usage chart'}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <span className="sm:hidden">{expanded ? 'Hide' : 'Show'}</span>
          <span className="hidden sm:inline">{expanded ? 'Hide chart' : 'Show chart'}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {expanded ? (
        <div className="border-t border-slate-100 px-4 py-4 dark:border-slate-800/80">
          {breakdown.items.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No files stored yet. Upload files to view storage distribution by category.
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center self-center sm:self-auto">
                <svg
                  viewBox="0 0 96 96"
                  className="h-24 w-24 -rotate-90"
                  role="img"
                  aria-label="Storage distribution donut chart"
                >
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.group}
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke={GROUP_COLORS[seg.group].stroke}
                      strokeWidth="12"
                      strokeDasharray={`${seg.dashLength} ${circumference}`}
                      strokeDashoffset={seg.dashOffset}
                    >
                      <title>
                        {seg.label}: {formatBytes(seg.bytes)} ({seg.count})
                      </title>
                    </circle>
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xs font-semibold text-slate-900 font-mono-tabular dark:text-slate-100">
                    {formatBytes(breakdown.totalBytes)}
                  </span>
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-3">
                <div
                  className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  aria-hidden="true"
                >
                  {breakdown.items.map((item) => (
                    <div
                      key={item.group}
                      style={{ width: `${Math.max(item.percent, 2)}%` }}
                      className={GROUP_COLORS[item.group].bg}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                  {breakdown.items.map((item) => {
                    const canFilter = Boolean(onSelectCategory && FILTERABLE_GROUPS.has(item.group));
                    const isActive = canFilter && activeCategory === item.group;
                    const rowInner = (
                      <>
                        <span className="flex items-center gap-2 min-w-0 text-slate-700 dark:text-slate-300">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-xs ${GROUP_COLORS[item.group].bg}`}
                            aria-hidden="true"
                          />
                          <span className="truncate font-medium">{item.label}</span>
                          <span className="text-slate-400 font-mono-tabular">({item.count})</span>
                        </span>
                        <span className="shrink-0 font-mono-tabular text-slate-600 dark:text-slate-400">
                          {formatBytes(item.bytes)}
                        </span>
                      </>
                    );

                    if (canFilter && onSelectCategory) {
                      return (
                        <button
                          key={item.group}
                          type="button"
                          onClick={() =>
                            onSelectCategory(
                              isActive ? 'all' : (item.group as FileCategory)
                            )
                          }
                          aria-pressed={isActive}
                          className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition-colors ${
                            isActive
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          {rowInner}
                        </button>
                      );
                    }

                    return (
                      <div
                        key={item.group}
                        className="flex items-center justify-between gap-2 px-2 py-1 text-xs"
                      >
                        {rowInner}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
