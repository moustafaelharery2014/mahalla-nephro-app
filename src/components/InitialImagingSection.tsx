import React, { useEffect, useState } from 'react';
import { ScanLine } from 'lucide-react';
import { ImagingContrast } from '../types';
import {
  IMAGING_CONTRAST_OPTIONS,
  INITIAL_IMAGING_CHIPS,
  imagingRequiresContrast
} from '../utils/constants';

const OTHER_KEY = '__other__';

interface InitialImagingSectionProps {
  imagingType: string;
  imagingContrast: ImagingContrast | '';
  imagingFindings: string;
  onChangeType: (value: string) => void;
  onChangeContrast: (value: ImagingContrast | '') => void;
  onChangeFindings: (value: string) => void;
}

/**
 * Optional compact "الأشعة الأولية / POCUS الاستقبال (Initial Imaging)" section
 * for Add Patient, Edit Patient Info, and Add/Edit Consult forms.
 */
export const InitialImagingSection: React.FC<InitialImagingSectionProps> = ({
  imagingType,
  imagingContrast,
  imagingFindings,
  onChangeType,
  onChangeContrast,
  onChangeFindings
}) => {
  const isPreset = INITIAL_IMAGING_CHIPS.includes(
    imagingType as (typeof INITIAL_IMAGING_CHIPS)[number]
  );
  const [customMode, setCustomMode] = useState<boolean>(
    Boolean(imagingType && !isPreset)
  );

  // Sync customMode when opening Edit modal on a patient with a custom initialImagingType
  useEffect(() => {
    if (imagingType && !INITIAL_IMAGING_CHIPS.includes(imagingType as (typeof INITIAL_IMAGING_CHIPS)[number])) {
      setCustomMode(true);
    } else if (!imagingType && !imagingFindings) {
      setCustomMode(false);
    }
  }, [imagingType, imagingFindings]);

  const activeChip = customMode ? OTHER_KEY : imagingType;
  const showContrast = imagingRequiresContrast(imagingType);

  const handleSelectChip = (chip: string) => {
    if (chip === OTHER_KEY) {
      if (customMode) {
        setCustomMode(false);
        onChangeType('');
        onChangeContrast('');
      } else {
        setCustomMode(true);
        if (isPreset) onChangeType('');
      }
      return;
    }

    // Tap active chip again to deselect
    if (!customMode && imagingType === chip) {
      onChangeType('');
      onChangeContrast('');
      return;
    }

    setCustomMode(false);
    onChangeType(chip);
    if (imagingRequiresContrast(chip)) {
      if (!imagingContrast) onChangeContrast('Without Contrast');
    } else {
      onChangeContrast('');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
          <ScanLine className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <span>الأشعة الأولية / POCUS الاستقبال</span>
          <span dir="ltr" className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
            (Initial Imaging — اختياري)
          </span>
        </div>
        {(imagingType || imagingFindings) && (
          <button
            type="button"
            onClick={() => {
              setCustomMode(false);
              onChangeType('');
              onChangeContrast('');
              onChangeFindings('');
            }}
            className="text-[11px] font-bold text-slate-500 hover:text-red-600 dark:hover:text-red-400"
          >
            مسح
          </button>
        )}
      </div>

      {/* Quick-select study chips */}
      <div dir="ltr" className="flex flex-wrap gap-1.5">
        {INITIAL_IMAGING_CHIPS.map((chip) => {
          const active = activeChip === chip;
          const isPocus = chip === 'ER POCUS';
          return (
            <button
              key={chip}
              type="button"
              onClick={() => handleSelectChip(chip)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition select-none ${
                active
                  ? isPocus
                    ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                    : 'bg-brand-600 text-white border-brand-600 shadow-xs'
                  : isPocus
                    ? 'bg-teal-50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-200 border-teal-200 dark:border-teal-800/70 hover:bg-teal-100 dark:hover:bg-teal-950/50'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {active ? `✓ ${chip}` : chip}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => handleSelectChip(OTHER_KEY)}
          dir="rtl"
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition select-none ${
            customMode
              ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {customMode ? '✓ أخرى' : 'أخرى'}
        </button>
      </div>

      {/* Custom free-text study name when "أخرى" is selected */}
      {customMode && (
        <div>
          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
            اسم الأشعة الأولية *
          </label>
          <input
            type="text"
            value={imagingType}
            onChange={(e) => {
              const val = e.target.value;
              onChangeType(val);
              if (imagingRequiresContrast(val) && !imagingContrast) {
                onChangeContrast('Without Contrast');
              } else if (!imagingRequiresContrast(val)) {
                onChangeContrast('');
              }
            }}
            placeholder="مثال: Doppler Lower Limbs, Abdominal X-Ray..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
      )}

      {/* Contrast toggle automatically shown for CT / MRI */}
      {showContrast && (
        <div>
          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
            الصبغة (Contrast)
          </label>
          <div dir="ltr" className="grid grid-cols-2 gap-2">
            {IMAGING_CONTRAST_OPTIONS.map((opt) => {
              const active = imagingContrast === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChangeContrast(opt)}
                  className={`py-1.5 px-2.5 rounded-xl text-[11px] font-bold border transition ${
                    active
                      ? opt === 'With Contrast'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Findings / Remarks */}
      <div>
        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
          نتيجة الأشعة الأولية / الملاحظات (Initial Imaging Findings)
        </label>
        <textarea
          rows={2}
          value={imagingFindings}
          onChange={(e) => onChangeFindings(e.target.value)}
          placeholder="e.g., Hydronephrosis / Backpressure, Free fluid, B-lines, IVC, Echogenicity..."
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>
    </div>
  );
};
