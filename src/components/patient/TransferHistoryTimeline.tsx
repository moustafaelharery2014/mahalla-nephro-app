import React from 'react';
import { ArrowLeft, ArrowLeftRight } from 'lucide-react';
import { TransferHistoryEntry } from '../../types';
import { formatDateArabic } from '../../utils/cairoTime';

interface Props {
  transfers?: TransferHistoryEntry[];
}

export const TransferHistoryTimeline: React.FC<Props> = ({ transfers }) => {
  if (!transfers || transfers.length === 0) return null;

  // Chronological order (oldest -> newest)
  const ordered = [...transfers].sort((a, b) => {
    const cmp = (a.date || '').localeCompare(b.date || '');
    if (cmp !== 0) return cmp;
    return (a.createdAtIso || '').localeCompare(b.createdAtIso || '');
  });

  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
          <ArrowLeftRight className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          سجل التنقلات (Transfer History)
        </h3>
        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
          {ordered.length}
        </span>
      </div>

      <ol className="relative border-r-2 border-sky-200 dark:border-sky-900/70 pr-4 space-y-3">
        {ordered.map((entry) => (
          <li key={entry.id} className="relative">
            <span className="absolute -right-[23px] top-1 w-3 h-3 rounded-full bg-sky-600 dark:bg-sky-400 ring-4 ring-white dark:ring-slate-900" />
            <div className="rounded-xl bg-slate-50/80 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-3 py-2 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <span className="px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {entry.fromWard}
                    {entry.fromBed ? ` (${entry.fromBed})` : ''}
                  </span>
                  <ArrowLeft className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span className="px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200">
                    {entry.toWard}
                    {entry.toBed ? ` (${entry.toBed})` : ''}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {formatDateArabic(entry.date)}
                </span>
              </div>

              {entry.reason && (
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {entry.reason}
                </p>
              )}

              <div className="text-[10px] font-semibold text-slate-400">
                بواسطة: {entry.transferredByName}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};
