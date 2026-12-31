import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Beaker,
  Calculator,
  CheckCircle2,
  Droplets,
  Gauge,
  Info,
  RotateCcw,
  UserCheck
} from 'lucide-react';
import { calculateEgfrCkdEpi2021 } from '../calculators/egfr';
import { analyzeAbg } from '../calculators/abg';
import { AmpouleSizeMl, calculateBicarbDeficit } from '../calculators/bicarb';
import { calculateKtvUrr, KtvAdequacyStatus } from '../calculators/ktv';
import { CalculatorPrefill, PatientSex } from '../types';
import { normalizeNumericInput, parseNumericValue } from '../utils/numeric';

type CalcTab = 'egfr' | 'abg' | 'bicarb' | 'ktv';

export const CalculatorsPage: React.FC = () => {
  const location = useLocation();
  const prefill = (location.state as { prefill?: CalculatorPrefill } | null)?.prefill;

  const [activeTab, setActiveTab] = useState<CalcTab>(prefill?.defaultTab ?? 'egfr');

  // eGFR state
  const [age, setAge] = useState(prefill?.age ?? '');
  const [sex, setSex] = useState<PatientSex>(prefill?.sex ?? 'male');
  const [scr, setScr] = useState(prefill?.cr ?? '');

  // ABG state
  const [ph, setPh] = useState(prefill?.ph ?? '');
  const [pco2, setPco2] = useState(prefill?.pco2 ?? '');
  const [hco3, setHco3] = useState(prefill?.hco3 ?? '');
  const [na, setNa] = useState(prefill?.na ?? '');
  const [cl, setCl] = useState('');
  const [albumin, setAlbumin] = useState('');

  // HCO3 Deficit state (simplified: Weight, Current HCO3, Ampoule size)
  const [weightKg, setWeightKg] = useState('');
  const [currentHco3, setCurrentHco3] = useState(prefill?.hco3 ?? '');
  const [ampouleSize, setAmpouleSize] = useState<AmpouleSizeMl>(25);

  // Kt/V & URR state (Daugirdas 1993 — Serum Urea mg/dL)
  const [preUrea, setPreUrea] = useState(prefill?.urea ?? '');
  const [postUrea, setPostUrea] = useState('');
  const [sessionHours, setSessionHours] = useState('4');
  const [ufLiters, setUfLiters] = useState('');
  const [postWeightKg, setPostWeightKg] = useState('');

  useEffect(() => {
    if (!prefill) return;
    if (prefill.defaultTab) setActiveTab(prefill.defaultTab);
    if (prefill.age) setAge(prefill.age);
    if (prefill.sex) setSex(prefill.sex);
    if (prefill.cr) setScr(prefill.cr);
    if (prefill.urea) setPreUrea(prefill.urea);
    if (prefill.ph) setPh(prefill.ph);
    if (prefill.pco2) setPco2(prefill.pco2);
    if (prefill.hco3) {
      setHco3(prefill.hco3);
      setCurrentHco3(prefill.hco3);
    }
    if (prefill.na) setNa(prefill.na);
  }, [prefill]);

  const egfrOutcome = useMemo(() => {
    if (!age && !scr) return null;
    return calculateEgfrCkdEpi2021(age, sex, scr);
  }, [age, sex, scr]);

  const abgOutcome = useMemo(() => {
    if (!ph && !pco2 && !hco3) return null;
    return analyzeAbg({ ph, pco2, hco3, na, cl, albumin });
  }, [ph, pco2, hco3, na, cl, albumin]);

  const bicarbOutcome = useMemo(() => {
    if (!weightKg && !currentHco3) return null;
    const parsedHco3 = parseNumericValue(currentHco3);
    if (!weightKg && parsedHco3 !== null && parsedHco3 >= 24 && parsedHco3 <= 60) {
      return {
        noDeficit: true,
        statusMessageAr: 'لا يوجد عجز — HCO3 ≥ 24 mEq/L'
      };
    }
    if (!weightKg || !currentHco3) return null;
    return calculateBicarbDeficit({
      weightKg,
      currentHco3,
      ampouleSizeMl: ampouleSize
    });
  }, [weightKg, currentHco3, ampouleSize]);

  const ktvOutcome = useMemo(() => {
    // Immediate warning if both pre & post Urea are entered and Post >= Pre
    if (preUrea && postUrea) {
      const preVal = parseNumericValue(preUrea);
      const postVal = parseNumericValue(postUrea);
      if (preVal !== null && postVal !== null && preVal > 0 && postVal >= preVal) {
        return {
          error:
            'تنبيه: قيمة اليوريا بعد الجلسة يجب أن تكون أقل من اليوريا قبل الجلسة (Post < Pre). راجع العينات أو الترتيب.'
        };
      }
    }
    if (!preUrea || !postUrea || !sessionHours || !ufLiters || !postWeightKg) {
      return null;
    }
    return calculateKtvUrr({
      preUrea,
      postUrea,
      sessionHours,
      ufLiters,
      postWeightKg
    });
  }, [preUrea, postUrea, sessionHours, ufLiters, postWeightKg]);

  const tabs: { id: CalcTab; label: string; sub: string; icon: React.ReactNode }[] = [
    {
      id: 'egfr',
      label: 'eGFR (CKD-EPI 2021)',
      sub: 'تقدير وظيفة الكلى',
      icon: <Activity className="w-4 h-4 shrink-0" />
    },
    {
      id: 'abg',
      label: 'ABG Analyzer',
      sub: 'غازات الدم و Anion Gap',
      icon: <Beaker className="w-4 h-4 shrink-0" />
    },
    {
      id: 'bicarb',
      label: 'HCO3 Deficit',
      sub: 'تعويض NaHCO3 8.4%',
      icon: <Droplets className="w-4 h-4 shrink-0" />
    },
    {
      id: 'ktv',
      label: 'Kt/V & URR',
      sub: 'كفاءة الغسيل الكلوي',
      icon: <Gauge className="w-4 h-4 shrink-0" />
    }
  ];

  const egfrBadgeStyle: Record<string, string> = {
    good: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    mild: 'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    moderate: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    severe: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
    critical: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
  };

  const ktvBadgeStyle: Record<KtvAdequacyStatus, string> = {
    inadequate:
      'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    acceptable:
      'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
    optimal:
      'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-6 h-6 text-brand-700 dark:text-brand-400 shrink-0" />
            <span>الحاسبات الطبية (تعمل بدون إنترنت)</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            تدعم الأرقام العربية والإنجليزية مع فحص القيم الفسيولوجية تلقائياً.
          </p>
        </div>
        {prefill?.patientName && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-800 text-brand-800 dark:text-brand-200 text-xs font-semibold">
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>تم تعبئة القيم تلقائياً من ملف: {prefill.patientName}</span>
          </div>
        )}
      </div>

      {/* Animated 4-Tab Bar (2x2 on mobile, 4-across on tablet/desktop to prevent clipping) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative rounded-xl px-2.5 py-2.5 text-center transition-colors ${
                active
                  ? 'text-brand-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="calc-tab-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  className="absolute inset-0 rounded-xl bg-white dark:bg-slate-800 shadow-soft border border-slate-200/70 dark:border-slate-700"
                />
              )}
              <span className="relative z-10 flex flex-col items-center gap-0.5 min-w-0">
                <span className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold flex-wrap leading-tight">
                  {tab.icon}
                  <span dir="ltr" className="ltr-field text-center">
                    {tab.label}
                  </span>
                </span>
                <span className="hidden sm:block text-[11px] opacity-75">{tab.sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: eGFR (CKD-EPI 2021) */}
      {activeTab === 'egfr' && (
        <motion.div
          key="egfr"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {/* Mandatory AKI Warning Banner */}
          <div className="rounded-2xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong className="font-bold">تنبيه إكلينيكي هام:</strong> معادلة{' '}
              <span dir="ltr" className="ltr-field font-semibold">
                CKD-EPI 2021
              </span>{' '}
              صالحة فقط في حالات استقرار وظائف الكلى (
              <span dir="ltr" className="ltr-field font-semibold">
                Steady-State CKD
              </span>
              )،{' '}
              <span className="underline font-bold">
                ولا تُستخدم لتقييم القصور الكلوي الحاد (AKI)
              </span>{' '}
              أو حالات تغيّر الكرياتينين السريع.
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-4">
            <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    dir="ltr"
                    className="ltr-field text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug"
                  >
                    eGFR (CKD-EPI 2021)
                  </h2>
                  <span
                    dir="ltr"
                    className="ltr-field inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300"
                  >
                    Race-Free
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  تقدير معدل الترشيح الكبيبي وتصنيف مراحل القصور الكلوي المزمن (KDIGO)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAge('');
                  setScr('');
                }}
                className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700 dark:hover:text-brand-400 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                مسح
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  العمر (سنة)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={age}
                  onChange={(e) => setAge(normalizeNumericInput(e.target.value))}
                  placeholder="e.g. 55"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  النوع
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['male', 'female'] as PatientSex[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSex(option)}
                      className={`py-2.5 rounded-xl text-sm font-bold border transition ${
                        sex === option
                          ? 'bg-brand-700 text-white border-brand-700 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {option === 'male' ? 'ذكر (Male)' : 'أنثى (Female)'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  <span dir="ltr" className="ltr-field inline-block">
                    Serum Creatinine (mg/dL)
                  </span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={scr}
                  onChange={(e) => setScr(normalizeNumericInput(e.target.value))}
                  placeholder="e.g. 2.1"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            {egfrOutcome?.error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {egfrOutcome.error}
              </div>
            )}

            {egfrOutcome?.result && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      معدل الترشيح الكبيبي المقدّر (<span dir="ltr" className="ltr-field">eGFR</span>)
                    </div>
                    <div className="flex items-baseline gap-2 mt-1" dir="ltr">
                      <span className="ltr-num text-4xl font-extrabold text-brand-700 dark:text-brand-400">
                        {egfrOutcome.result.egfr}
                      </span>
                      <span className="ltr-field text-sm font-semibold text-slate-500 dark:text-slate-400">
                        mL/min/1.73m²
                      </span>
                    </div>
                  </div>
                  <div
                    className={`px-4 py-2 rounded-xl border text-sm font-bold ${
                      egfrBadgeStyle[egfrOutcome.result.severity]
                    }`}
                  >
                    <div>{egfrOutcome.result.stageTitleAr}</div>
                    <div dir="ltr" className="ltr-field text-xs opacity-85 mt-0.5">
                      KDIGO {egfrOutcome.result.stage}: {egfrOutcome.result.stageDescEn}
                    </div>
                  </div>
                </div>
                <div
                  dir="ltr"
                  className="ltr-field text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 rounded-xl px-3 py-2 border border-slate-200/70 dark:border-slate-800 overflow-x-auto"
                >
                  eGFR = {egfrOutcome.result.formulaDisplay}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Tab 2: ABG Analyzer */}
      {activeTab === 'abg' && (
        <motion.div
          key="abg"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-5">
            <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <h2
                  dir="ltr"
                  className="ltr-field text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug"
                >
                  ABG Analyzer
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  فحص اتساق هندرسون + الاضطراب الأساسي والتعويض +{' '}
                  <span dir="ltr" className="ltr-field">
                    Anion Gap &amp; Delta-Delta
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPh('');
                  setPco2('');
                  setHco3('');
                  setNa('');
                  setCl('');
                  setAlbumin('');
                }}
                className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700 dark:hover:text-brand-400 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                مسح
              </button>
            </div>

            <div>
              <div className="text-xs font-bold text-brand-700 dark:text-brand-400 mb-2">
                القيم الأساسية (مطلوبة)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    <span dir="ltr" className="ltr-field inline-block">
                      pH <span className="text-slate-400 font-semibold">(7.35–7.45)</span>
                    </span>
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={ph}
                    onChange={(e) => setPh(normalizeNumericInput(e.target.value))}
                    placeholder="e.g. 7.24"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    <span dir="ltr" className="ltr-field inline-block">
                      pCO2 (mmHg) <span className="text-slate-400 font-semibold">(35–45)</span>
                    </span>
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={pco2}
                    onChange={(e) => setPco2(normalizeNumericInput(e.target.value))}
                    placeholder="e.g. 26"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    <span dir="ltr" className="ltr-field inline-block">
                      HCO3 (mEq/L) <span className="text-slate-400 font-semibold">(22–26)</span>
                    </span>
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={hco3}
                    onChange={(e) => setHco3(normalizeNumericInput(e.target.value))}
                    placeholder="e.g. 11"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
                قيم اختيارية لحساب{' '}
                <span dir="ltr" className="ltr-field">
                  Anion Gap &amp; Delta-Delta
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    <span dir="ltr" className="ltr-field inline-block">
                      Na (mEq/L)
                    </span>
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={na}
                    onChange={(e) => setNa(normalizeNumericInput(e.target.value))}
                    placeholder="e.g. 138"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    <span dir="ltr" className="ltr-field inline-block">
                      Cl (mEq/L)
                    </span>
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={cl}
                    onChange={(e) => setCl(normalizeNumericInput(e.target.value))}
                    placeholder="e.g. 102"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    <span dir="ltr" className="ltr-field inline-block">
                      Albumin (g/dL)
                    </span>
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={albumin}
                    onChange={(e) => setAlbumin(normalizeNumericInput(e.target.value))}
                    placeholder="e.g. 2.8"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>
            </div>

            {abgOutcome?.error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {abgOutcome.error}
              </div>
            )}

            {abgOutcome?.result && (
              <div className="space-y-3.5 pt-2">
                {/* Step 1: Henderson Validity Check */}
                <div
                  className={`rounded-2xl border p-4 flex items-start gap-3 ${
                    abgOutcome.result.isValidSample
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800'
                  }`}
                >
                  {abgOutcome.result.isValidSample ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1 flex-1 min-w-0">
                    <div
                      className={`text-sm font-bold ${
                        abgOutcome.result.isValidSample
                          ? 'text-emerald-900 dark:text-emerald-200'
                          : 'text-rose-900 dark:text-rose-200'
                      }`}
                    >
                      1. فحص اتساق العينة (Modified Henderson): {abgOutcome.result.validityMessageAr}
                    </div>
                    <div
                      dir="ltr"
                      className="ltr-field text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1"
                    >
                      <span>[H⁺] = {abgOutcome.result.hydrogenIon} nEq/L</span>
                      <span>Expected pH = {abgOutcome.result.expectedPh}</span>
                      <span>|ΔpH| = {abgOutcome.result.phDifference}</span>
                    </div>
                  </div>
                </div>

                {/* Step 2: Primary Disorder & Compensation */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        2. التشخيص الحمضي القاعدي والتعويض
                      </div>
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {abgOutcome.result.primaryDisorderAr}
                      </h3>
                      <div dir="ltr" className="ltr-field text-xs font-semibold text-brand-700 dark:text-brand-400">
                        {abgOutcome.result.primaryDisorderEn}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold border ${
                        abgOutcome.result.disorderCategory === 'normal'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                          : abgOutcome.result.disorderCategory === 'simple'
                          ? 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800'
                          : 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                      }`}
                    >
                      {abgOutcome.result.disorderCategory === 'normal'
                        ? 'طبيعي'
                        : abgOutcome.result.disorderCategory === 'simple'
                        ? 'اضطراب بسيط (Simple)'
                        : 'اضطراب مختلط (Mixed)'}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {abgOutcome.result.compensationAssessmentAr}
                  </p>

                  {abgOutcome.result.compensationFormula && (
                    <div
                      dir="ltr"
                      className="ltr-field text-xs bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 space-y-1 overflow-x-auto"
                    >
                      <div className="text-slate-500 dark:text-slate-400">
                        {abgOutcome.result.compensationFormula}
                      </div>
                      {abgOutcome.result.expectedRangeText && (
                        <div className="font-bold text-slate-800 dark:text-slate-100">
                          Expected: {abgOutcome.result.expectedRangeText}
                        </div>
                      )}
                    </div>
                  )}

                  {abgOutcome.result.additionalFindingsAr.map((note, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200"
                    >
                      {note}
                    </div>
                  ))}
                </div>

                {/* Step 3: Anion Gap & Delta-Delta */}
                {abgOutcome.result.anionGap !== undefined && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 p-4 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      3. فجوة الأنيونات (<span dir="ltr" className="ltr-field">Anion Gap</span>) و{' '}
                      <span dir="ltr" className="ltr-field">Delta-Delta</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
                        <div dir="ltr" className="ltr-field text-[11px] text-slate-500">
                          Anion Gap
                        </div>
                        <div dir="ltr" className="ltr-num text-xl font-extrabold text-slate-900 dark:text-white">
                          {abgOutcome.result.anionGap}{' '}
                          <span className="text-xs font-normal text-slate-400">mEq/L</span>
                        </div>
                      </div>
                      {abgOutcome.result.correctedAnionGap !== undefined && (
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-brand-200 dark:border-brand-800 p-3">
                          <div
                            dir="ltr"
                            className="ltr-field text-[11px] text-brand-700 dark:text-brand-400 font-semibold"
                          >
                            Corrected AG (Alb)
                          </div>
                          <div
                            dir="ltr"
                            className="ltr-num text-xl font-extrabold text-brand-700 dark:text-brand-400"
                          >
                            {abgOutcome.result.correctedAnionGap}{' '}
                            <span className="text-xs font-normal opacity-75">mEq/L</span>
                          </div>
                        </div>
                      )}
                      {abgOutcome.result.isHagma && (
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 p-3">
                          <div
                            dir="ltr"
                            className="ltr-field text-[11px] text-amber-700 dark:text-amber-400 font-semibold"
                          >
                            Delta-Delta (ΔAG/ΔHCO3)
                          </div>
                          <div
                            dir="ltr"
                            className="ltr-num text-xl font-extrabold text-amber-700 dark:text-amber-400"
                          >
                            {abgOutcome.result.deltaDeltaRatio !== null &&
                            abgOutcome.result.deltaDeltaRatio !== undefined
                              ? abgOutcome.result.deltaDeltaRatio
                              : '∞ (HCO3 ≥ 24)'}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {abgOutcome.result.agClassificationAr}
                    </div>
                    {abgOutcome.result.deltaDeltaInterpretationAr && (
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {abgOutcome.result.deltaDeltaInterpretationAr}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Tab 3: HCO3 Deficit (Simplified, Guideline-Aligned) */}
      {activeTab === 'bicarb' && (
        <motion.div
          key="bicarb"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-5">
            <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    dir="ltr"
                    className="ltr-field text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug"
                  >
                    HCO3 Deficit
                  </h2>
                  <span
                    dir="ltr"
                    className="ltr-field inline-flex items-center px-2.5 py-0.5 rounded-lg bg-brand-50 dark:bg-brand-950/60 border border-brand-200/80 dark:border-brand-800/80 text-[11px] font-bold text-brand-800 dark:text-brand-300"
                  >
                    NaHCO3 8.4% — 1 mEq/mL
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  المعادلة السريرية القياسية (معامل توزيع ثابت{' '}
                  <span dir="ltr" className="ltr-num font-bold">
                    0.5
                  </span>{' '}
                  • مرجع{' '}
                  <span dir="ltr" className="ltr-num font-bold">
                    24 mEq/L
                  </span>
                  )
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWeightKg('');
                  setCurrentHco3('');
                }}
                className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700 dark:hover:text-brand-400 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                مسح
              </button>
            </div>

            {/* Only 2 Numeric Inputs: Weight (kg) & Current HCO3 (mEq/L) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  الوزن (<span dir="ltr" className="ltr-field">kg</span>)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={weightKg}
                  onChange={(e) => setWeightKg(normalizeNumericInput(e.target.value))}
                  placeholder="e.g. 70"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  <span dir="ltr" className="ltr-field">HCO3</span> الحالي (
                  <span dir="ltr" className="ltr-field">mEq/L</span>)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={currentHco3}
                  onChange={(e) => setCurrentHco3(normalizeNumericInput(e.target.value))}
                  placeholder="e.g. 10"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            {/* Ampoule Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                حجم الأمبول المتاح (
                <span dir="ltr" className="ltr-field">
                  NaHCO3 8.4% = 1 mEq/mL
                </span>
                )
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-lg">
                {([25, 50] as AmpouleSizeMl[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setAmpouleSize(sz)}
                    className={`py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-bold border transition ${
                      ampouleSize === sz
                        ? 'bg-brand-700 text-white border-brand-700 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <span dir="ltr" className="ltr-field inline-block">
                      NaHCO3 8.4% — {sz} mL ({sz} mEq)
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {bicarbOutcome?.error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {bicarbOutcome.error}
              </div>
            )}

            {/* Clean status message when Current HCO3 >= 24 */}
            {bicarbOutcome?.noDeficit && (
              <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="text-sm sm:text-base font-extrabold text-emerald-900 dark:text-emerald-200">
                  لا يوجد عجز —{' '}
                  <span dir="ltr" className="ltr-num">
                    HCO3 ≥ 24 mEq/L
                  </span>
                </div>
              </div>
            )}

            {/* Results: Initial Safe Dose (50% over 4-8 hrs) PROMINENTLY FIRST, Total Deficit beneath */}
            {bicarbOutcome?.result && (
              <div className="space-y-3">
                {/* Primary Highlighted Card: Initial Safe Dose (50% over 4-8 hrs) */}
                <div className="rounded-2xl border-2 border-brand-600/50 dark:border-brand-500/50 bg-brand-50/80 dark:bg-brand-950/40 p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      dir="ltr"
                      className="ltr-field text-xs sm:text-sm font-extrabold text-brand-800 dark:text-brand-300"
                    >
                      Initial Dose (50% over 4–8 hrs)
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-brand-700 text-white">
                      الجرعة المبدئية الموصى بها
                    </span>
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-3 pt-1">
                    <div dir="ltr" className="ltr-num text-3xl sm:text-4xl font-extrabold text-brand-800 dark:text-brand-200">
                      {bicarbOutcome.result.initialHalfDoseMeq}{' '}
                      <span className="text-sm sm:text-base font-bold opacity-75">mEq</span>
                    </div>
                    <div className="inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-brand-200 dark:border-brand-800 text-sm sm:text-base font-extrabold text-brand-800 dark:text-brand-200">
                      <span>≈</span>
                      <span dir="ltr" className="ltr-num">
                        {bicarbOutcome.result.initialHalfAmpoules}
                      </span>
                      <span>أمبول</span>
                      <span dir="ltr" className="ltr-num text-xs font-bold text-slate-500 dark:text-slate-400">
                        ({bicarbOutcome.result.ampouleSizeMl} mL)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Secondary Card Beneath: Total Deficit (to 24 mEq/L) */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div
                        dir="ltr"
                        className="ltr-field text-xs font-bold text-slate-600 dark:text-slate-300"
                      >
                        Total Deficit (to 24 mEq/L)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        إجمالي العجز النظري حتى 24
                      </div>
                    </div>
                    <div className="text-left" dir="ltr">
                      <div className="ltr-num text-xl font-extrabold text-slate-900 dark:text-white">
                        {bicarbOutcome.result.totalDeficitMeq}{' '}
                        <span className="text-xs font-semibold text-slate-400">mEq</span>
                      </div>
                      <div className="text-xs font-bold text-brand-700 dark:text-brand-400" dir="rtl">
                        ≈{' '}
                        <span dir="ltr" className="ltr-num">
                          {bicarbOutcome.result.totalAmpoules}
                        </span>{' '}
                        أمبول (
                        <span dir="ltr" className="ltr-num">
                          {bicarbOutcome.result.ampouleSizeMl} mL
                        </span>
                        )
                      </div>
                    </div>
                  </div>

                  <div
                    dir="ltr"
                    className="ltr-field text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 rounded-xl px-3 py-2 border border-slate-200/80 dark:border-slate-800 overflow-x-auto"
                  >
                    Total Deficit = {bicarbOutcome.result.formulaDisplay}
                  </div>
                </div>
              </div>
            )}

            {/* Concise Guideline Clinical Note */}
            <div className="rounded-2xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
                <strong className="font-bold">ملاحظة إكلينيكية:</strong> في التعويض الوريدي الحاد،
                أعد فحص <span dir="ltr" className="ltr-field font-semibold">ABG</span> بعد الجرعة
                المبدئية، واستهدف مبدئياً{' '}
                <span dir="ltr" className="ltr-field font-bold">
                  pH ≥ 7.20
                </span>{' '}
                (
                <span dir="ltr" className="ltr-field font-semibold">
                  HCO3 ~15–18 mEq/L
                </span>
                ) مع متابعة <span dir="ltr" className="ltr-field font-bold">K⁺</span> و{' '}
                <span dir="ltr" className="ltr-field font-bold">Ionized Ca²⁺</span>.
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Tab 4: Kt/V & URR (Daugirdas 1993 — Using Serum Urea, NOT BUN) */}
      {activeTab === 'ktv' && (
        <motion.div
          key="ktv"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-5">
            <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    dir="ltr"
                    className="ltr-field text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug"
                  >
                    Kt/V &amp; URR
                  </h2>
                  <span
                    dir="ltr"
                    className="ltr-field inline-flex items-center px-2.5 py-0.5 rounded-lg bg-brand-50 dark:bg-brand-950/60 border border-brand-200/80 dark:border-brand-800/80 text-[11px] font-bold text-brand-800 dark:text-brand-300"
                  >
                    Daugirdas 1993 • Serum Urea (mg/dL)
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  حساب كفاءة جلسة الغسيل الكلوي (
                  <span dir="ltr" className="ltr-field font-semibold">
                    spKt/V &amp; URR%
                  </span>
                  ) باستخدام اليوريا بالدم (وليس BUN) وفق معايير{' '}
                  <span dir="ltr" className="ltr-field font-semibold">
                    KDOQI
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreUrea('');
                  setPostUrea('');
                  setSessionHours('4');
                  setUfLiters('');
                  setPostWeightKg('');
                }}
                className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700 dark:hover:text-brand-400 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                إعادة ضبط
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  <span dir="ltr" className="ltr-field block text-slate-800 dark:text-slate-200">
                    Pre-dialysis Urea (mg/dL)
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    اليوريا قبل الجلسة
                  </span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={preUrea}
                  onChange={(e) => setPreUrea(normalizeNumericInput(e.target.value))}
                  placeholder="e.g. 150"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  <span dir="ltr" className="ltr-field block text-slate-800 dark:text-slate-200">
                    Post-dialysis Urea (mg/dL)
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    اليوريا بعد الجلسة
                  </span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={postUrea}
                  onChange={(e) => setPostUrea(normalizeNumericInput(e.target.value))}
                  placeholder="e.g. 45"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  <span dir="ltr" className="ltr-field block text-slate-800 dark:text-slate-200">
                    Session Duration — t (hours)
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    مدة الجلسة بالساعات
                  </span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={sessionHours}
                  onChange={(e) => setSessionHours(normalizeNumericInput(e.target.value))}
                  placeholder="4"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  <span dir="ltr" className="ltr-field block text-slate-800 dark:text-slate-200">
                    UF Volume (L)
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    كمية السحب UF باللتر
                  </span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={ufLiters}
                  onChange={(e) => setUfLiters(normalizeNumericInput(e.target.value))}
                  placeholder="e.g. 2.5"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  <span dir="ltr" className="ltr-field block text-slate-800 dark:text-slate-200">
                    Post-dialysis Weight — W (kg)
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    الوزن بعد الجلسة (<span dir="ltr" className="ltr-field">kg</span>)
                  </span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={postWeightKg}
                  onChange={(e) => setPostWeightKg(normalizeNumericInput(e.target.value))}
                  placeholder="e.g. 70"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            {ktvOutcome?.error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {ktvOutcome.error}
              </div>
            )}

            {ktvOutcome?.result && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* spKt/V Result Card */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="ltr-field text-xs font-bold text-slate-500 dark:text-slate-400">
                        Single-Pool Kt/V (spKt/V)
                      </span>
                      <span dir="ltr" className="ltr-field text-[11px] font-semibold text-slate-400">
                        KDOQI 3x/wk HD
                      </span>
                    </div>
                    <div dir="ltr" className="ltr-num text-4xl font-extrabold text-brand-700 dark:text-brand-400">
                      {ktvOutcome.result.spKtV.toFixed(2)}
                    </div>
                    <div
                      className={`inline-flex items-center px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold ${
                        ktvBadgeStyle[ktvOutcome.result.ktvStatus]
                      }`}
                    >
                      {ktvOutcome.result.ktvBadgeAr}
                    </div>
                  </div>

                  {/* URR (%) Result Card */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="ltr-field text-xs font-bold text-slate-500 dark:text-slate-400">
                        Urea Reduction Ratio (URR)
                      </span>
                      <span dir="ltr" className="ltr-field text-[11px] font-semibold text-slate-400">
                        Target ≥ 65%
                      </span>
                    </div>
                    <div dir="ltr" className="ltr-num text-4xl font-extrabold text-slate-900 dark:text-white">
                      {ktvOutcome.result.urrPercent.toFixed(1)}
                      <span className="text-lg font-bold text-slate-400">%</span>
                    </div>
                    <div
                      className={`inline-flex items-center px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold ${
                        ktvOutcome.result.urrAdequate
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                          : 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                      }`}
                    >
                      {ktvOutcome.result.urrBadgeAr}
                    </div>
                  </div>
                </div>

                <div
                  dir="ltr"
                  className="ltr-field text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 rounded-xl px-3.5 py-2 border border-slate-200 dark:border-slate-800 overflow-x-auto"
                >
                  {ktvOutcome.result.formulaDisplay}
                </div>
              </div>
            )}

            {/* Slow-Flow Sampling Tip */}
            <div className="rounded-2xl border border-sky-200 dark:border-sky-800/80 bg-sky-50 dark:bg-sky-950/40 p-4 flex items-start gap-3">
              <Info className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-sky-900 dark:text-sky-200 leading-relaxed">
                <strong className="font-bold">نصيحة سحب العينة:</strong> يجب سحب عينة اليوريا بعد
                الجلسة بطريقة التدفق البطيء (
                <span dir="ltr" className="ltr-field font-bold">
                  Slow-Flow Method
                </span>
                : خفض سرعة مضخة الدم إلى{' '}
                <span dir="ltr" className="ltr-num font-semibold">
                  50–100 mL/min
                </span>{' '}
                لمدة 15 ثانية قبل السحب من الخط الشرياني) لتجنب خطأ إعادة الدوران (
                <span dir="ltr" className="ltr-field font-semibold">
                  Access Recirculation
                </span>
                ).
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};
