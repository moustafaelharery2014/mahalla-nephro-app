import React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  COMPLAINT_QUICK_TAGS,
  PMH_QUICK_TAGS,
  hasDclAlert,
  orderComplaintTagsWithDclFirst
} from '../utils/constants';

interface ChecklistProps {
  selected: string[];
  onChange: (next: string[]) => void;
}

/**
 * Compact wrap grid of toggleable Past Medical History (PMH) chips (LTR medical labels).
 */
export const PmhChecklist: React.FC<ChecklistProps> = ({ selected, onChange }) => {
  const toggle = (tag: string) => {
    if (selected.includes(tag)) {
      onChange(selected.filter((t) => t !== tag));
    } else {
      onChange([...selected, tag]);
    }
  };

  return (
    <div dir="ltr" className="flex flex-wrap gap-1.5 mb-2">
      {PMH_QUICK_TAGS.map((tag) => {
        const active = selected.includes(tag);
        return (
          <button
            key={tag}
            type="button"
            onClick={() => toggle(tag)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition select-none ${
              active
                ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {active ? `✓ ${tag}` : tag}
          </button>
        );
      })}
    </div>
  );
};

/**
 * Compact wrap grid of toggleable Chief Complaint chips with DCL placed FIRST
 * and highlighted in red when selected.
 */
export const ComplaintChecklist: React.FC<ChecklistProps> = ({ selected, onChange }) => {
  const toggle = (tag: string) => {
    if (selected.includes(tag)) {
      onChange(selected.filter((t) => t !== tag));
    } else {
      const next = [...selected, tag];
      onChange(orderComplaintTagsWithDclFirst(next));
    }
  };

  return (
    <div dir="ltr" className="flex flex-wrap gap-1.5 mb-2">
      {COMPLAINT_QUICK_TAGS.map((tag) => {
        const active = selected.includes(tag);
        const isDcl = tag === 'DCL';
        return (
          <button
            key={tag}
            type="button"
            onClick={() => toggle(tag)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition select-none ${
              isDcl
                ? active
                  ? 'bg-red-600 text-white border-red-600 shadow-sm ring-2 ring-red-500/30'
                  : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800/70 hover:bg-red-100 dark:hover:bg-red-950/50'
                : active
                  ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {isDcl ? (active ? '⚠ DCL' : 'DCL') : active ? `✓ ${tag}` : tag}
          </button>
        );
      })}
    </div>
  );
};

/**
 * Prominent red DCL alert badge rendered on patient cards, headers, consult cards, and PDF.
 */
export const DclAlertBadge: React.FC<{
  complaintTags?: string[];
  complaintHpi?: string;
  size?: 'xs' | 'sm';
  className?: string;
}> = ({ complaintTags, complaintHpi, size = 'xs', className = '' }) => {
  if (!hasDclAlert(complaintTags, complaintHpi)) return null;

  return (
    <span
      dir="ltr"
      title="Disturbed Conscious Level (DCL)"
      className={`ltr-field inline-flex items-center gap-1 rounded-md font-extrabold bg-red-600 text-white shadow-xs shrink-0 ${
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-1.5 py-0.5 text-[10px]'
      } ${className}`}
    >
      <AlertTriangle className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
      DCL
    </span>
  );
};

/**
 * Compact display pills for Complaint tags — enforces strict DCL-first priority.
 */
export const ComplaintTagsPills: React.FC<{
  tags?: string[];
  complaintHpi?: string;
  className?: string;
}> = ({ tags, complaintHpi, className = '' }) => {
  const ordered = orderComplaintTagsWithDclFirst(tags);
  const dclFromTextOnly =
    !ordered.some((t) => t.toUpperCase() === 'DCL') &&
    hasDclAlert(undefined, complaintHpi);
  const finalList = dclFromTextOnly ? ['DCL', ...ordered] : ordered;

  if (finalList.length === 0) return null;

  return (
    <div dir="ltr" className={`flex flex-wrap gap-1 ${className}`}>
      {finalList.map((tag) => {
        const isDcl = tag.toUpperCase() === 'DCL';
        return (
          <span
            key={tag}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
              isDcl
                ? 'bg-red-600 text-white border-red-600 shadow-xs'
                : 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 border-sky-200 dark:border-sky-800/60'
            }`}
          >
            {isDcl && <AlertTriangle className="w-3 h-3" />}
            {tag}
          </span>
        );
      })}
    </div>
  );
};

/**
 * Compact display pills for PMH tags.
 */
export const PmhTagsPills: React.FC<{
  tags?: string[];
  className?: string;
}> = ({ tags, className = '' }) => {
  if (!tags || tags.length === 0) return null;

  return (
    <div dir="ltr" className={`flex flex-wrap gap-1 ${className}`}>
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
        >
          {tag}
        </span>
      ))}
    </div>
  );
};
