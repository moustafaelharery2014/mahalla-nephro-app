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
  RotateCcw,
  UserCheck
} from 'lucide-react';
import { calculateEgfrCkdEpi2021 } from '../calculators/egfr';
import { analyzeAbg } from '../calculators/abg';
import { AmpouleSizeMl, calculateBicarbDeficit } from '../calculators/bicarb';
import { CalculatorPrefill, PatientSex } from '../types';
import { normalizeNumericInput } from '../utils/numeric';

type CalcTab = 'egfr' | 'abg' | 'bicarb';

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

  // Bicarb state
  const [weightKg, setWeightKg] = useState('');
  const [currentHco3, setCurrentHco3] = useState(prefill?.hco3 ?? '');
  const [targetHco3, setTargetHco3] = useState('18');
  const [distFactor, setDistFactor] = useState('0.5');
  const [ampouleSize, setAmpouleSize] = useState<AmpouleSizeMl>(25);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.defaultTab) setActiveTab(prefill.defaultTab);
    if (prefill.age) setAge(prefill.age);
    if (prefill.sex) setSex(prefill.sex);
    if (prefill.cr) setScr(prefill.cr);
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
    return calculateBicarbDeficit({
      weightKg,
      currentHco3,
      targetHco3,
      distributionFactor: distFactor,
      ampouleSizeMl: ampouleSize
    });
  }, [weightKg, currentHco3, targetHco3, distFactor, ampouleSize]);

  const tabs: { id: CalcTab; label: string; sub: string; icon: React.ReactNode }[] = [
    { id: 'egfr', label: 'eGFR (CKD-EPI 2021)', sub: 'معدل الترشيح الكبيبي', icon: <Activity className="w-4 h-4" /> },
    { id: 'abg', label: 'تحليل ABG', sub: 'غازات الدم وفجوة الأنيونات', icon: <Beaker className="w-4 h-4" /> },
    { id: 'bicarb', label: 'عجز البيكربونات', sub: 'حساب أمبولات 8.4%', icon: <Droplets className="w-4 h-4" /> }
  ];

  const egfrBadgeStyle: Record<string, string> = {
    good: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    mild: 'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    moderate: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    severe: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
    critical: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-6 h-6 text-brand-700 dark:text-brand-400" />
            الحاسبات الطبية (تعمل بدون إنترنت)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            تدعم الأرقام العربية والإنجليزية مع فحص القيم الفسيولوجية تلقائياً.
          </p>
        </div>
        {prefill?.patientName && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-800 text-brand-800 dark:text-brand-200 text-xs font-semibold">
            <UserCheck className="w-4 h-4" />
            تم تعبئة القيم تلقائياً من ملف: {prefill.patientName}
          </div>
        )}
      </div>

      {/* Animated Segmented Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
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
              <span className="relative z-10 flex flex-col items-center gap-0.5">
                <span className="flex items-center gap-1.5 text-xs sm:text-sm font-bold">
                  {tab.icon}
                  <span className="truncate">{tab.label}</span>
                </span>
                <span className="hidden sm:block text-[11px] opacity-75">{tab.sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: eGFR CKD-EPI 2021 */}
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
              <span className="ltr-num font-semibold">CKD-EPI 2021</span> صالحة فقط في حالات استقرار
              وظائف الكلى (<span className="ltr-field font-semibold">Steady-State CKD</span>)،{' '}
              <span className="underline font-bold">ولا تُستخدم لتقييم القصور الكلوي الحاد (AKI)</span>{' '}
              أو حالات تغيّر الكرياتينين السريع.
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 dark:text-white">
                معادلة CKD-EPI 2021 (Race-Free)
              </h2>
              <button
                type="button"
                onClick={() => {
                  setAge('');
                  setScr('');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700 dark:hover:text-brand-400 transition"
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
                  Serum Creatinine (mg/dL)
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
                      معدل الترشيح الكبيبي المقدّر (eGFR)
                    </div>
                    <div className="flex items-baseline gap-2 mt-1">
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
                    <div className="ltr-field text-xs opacity-85 mt-0.5">
                      KDIGO {egfrOutcome.result.stage}: {egfrOutcome.result.stageDescEn}
                    </div>
                  </div>
                </div>
                <div className="ltr-field text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 rounded-xl px-3 py-2 border border-slate-200/70 dark:border-slate-800 overflow-x-auto">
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
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white">
                  محلل غازات الدم الشرياني (ABG Analyzer)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  فحص اتساق هندرسون + الاضطراب الأساسي والتعويض + فجوة الأنيونات و Delta-Delta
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
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700 dark:hover:text-brand-400 transition"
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
                    pH <span className="ltr-num text-slate-400">(7.35–7.45)</span>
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
                    pCO2 (mmHg) <span className="ltr-num text-slate-400">(35–45)</span>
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
                    HCO3 (mEq/L) <span className="ltr-num text-slate-400">(22–26)</span>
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
                قيم اختيارية لحساب Anion Gap و Delta-Delta
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Na (mEq/L)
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
                    Cl (mEq/L)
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
                    Albumin (g/dL)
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
                  <div className="space-y-1 flex-1">
                    <div
                      className={`text-sm font-bold ${
                        abgOutcome.result.isValidSample
                          ? 'text-emerald-900 dark:text-emerald-200'
                          : 'text-rose-900 dark:text-rose-200'
                      }`}
                    >
                      1. فحص اتساق العينة (Modified Henderson): {abgOutcome.result.validityMessageAr}
                    </div>
                    <div className="ltr-field text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                      <span>[H⁺] = {abgOutcome.result.hydrogenIon} nEq/L</span>
                      <span>Expected pH = {abgOutcome.result.expectedPh}</span>
                      <span>|ΔpH| = {abgOutcome.result.phDifference}</span>
                    </div>
                  </div>
                </div>

                {/* Step 2: Primary Disorder & Compensation */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        2. التشخيص الحمضي القاعدي والتعويض
                      </div>
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {abgOutcome.result.primaryDisorderAr}
                      </h3>
                      <div className="ltr-field text-xs font-semibold text-brand-700 dark:text-brand-400">
                        {abgOutcome.result.primaryDisorderEn}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${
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
                    <div className="ltr-field text-xs bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 space-y-1">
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
                      3. فجوة الأنيونات (Anion Gap) و Delta-Delta
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
                        <div className="text-[11px] text-slate-500">Anion Gap</div>
                        <div className="ltr-num text-xl font-extrabold text-slate-900 dark:text-white">
                          {abgOutcome.result.anionGap}{' '}
                          <span className="text-xs font-normal text-slate-400">mEq/L</span>
                        </div>
                      </div>
                      {abgOutcome.result.correctedAnionGap !== undefined && (
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-brand-200 dark:border-brand-800 p-3">
                          <div className="text-[11px] text-brand-700 dark:text-brand-400 font-semibold">
                            Corrected AG (Alb)
                          </div>
                          <div className="ltr-num text-xl font-extrabold text-brand-700 dark:text-brand-400">
                            {abgOutcome.result.correctedAnionGap}{' '}
                            <span className="text-xs font-normal opacity-75">mEq/L</span>
                          </div>
                        </div>
                      )}
                      {abgOutcome.result.isHagma && (
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 p-3">
                          <div className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                            Delta-Delta (ΔAG/ΔHCO3)
                          </div>
                          <div className="ltr-num text-xl font-extrabold text-amber-700 dark:text-amber-400">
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

      {/* Tab 3: Bicarbonate Deficit Calculator */}
      {activeTab === 'bicarb' && (
        <motion.div
          key="bicarb"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white">
                  حاسبة عجز البيكربونات (NaHCO3 8.4% — 1 mEq/mL)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  تحسب العجز الكلي والجرعة المبدئية (50%) وعدد الأمبولات بدقة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWeightKg('');
                  setCurrentHco3('');
                  setTargetHco3('18');
                  setDistFactor('0.5');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700 dark:hover:text-brand-400 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                إعادة ضبط
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  الوزن (kg)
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
                  HCO3 الحالي (mEq/L)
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
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  HCO3 المستهدف (mEq/L)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={targetHco3}
                  onChange={(e) => setTargetHco3(normalizeNumericInput(e.target.value))}
                  placeholder="18"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  معامل التوزيع (Factor)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={distFactor}
                  onChange={(e) => setDistFactor(normalizeNumericInput(e.target.value))}
                  placeholder="0.5"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                حجم الأمبول المتاح (NaHCO3 8.4% = 1 mEq/mL)
              </label>
              <div className="grid grid-cols-2 gap-2.5 max-w-md">
                {([25, 50] as AmpouleSizeMl[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setAmpouleSize(sz)}
                    className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition ${
                      ampouleSize === sz
                        ? 'bg-brand-700 text-white border-brand-700 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <span className="ltr-num">8.4% — {sz} mL ({sz} mEq)</span>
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

            {bicarbOutcome?.result && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4 space-y-1">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      العجز الكلي للبيكربونات (Total Deficit)
                    </div>
                    <div className="ltr-num text-3xl font-extrabold text-slate-900 dark:text-white">
                      {bicarbOutcome.result.totalDeficitMeq}{' '}
                      <span className="text-sm font-semibold text-slate-400">mEq</span>
                    </div>
                    <div className="text-sm font-bold text-brand-700 dark:text-brand-400 pt-1">
                      ≈ <span className="ltr-num">{bicarbOutcome.result.totalAmpoules}</span> أمبول
                      (<span className="ltr-num">{bicarbOutcome.result.ampouleSizeMl} mL</span>)
                    </div>
                  </div>

                  <div className="rounded-2xl border-2 border-brand-600/40 dark:border-brand-500/40 bg-brand-50/70 dark:bg-brand-950/40 p-4 space-y-1">
                    <div className="text-xs font-bold text-brand-800 dark:text-brand-300">
                      الجرعة المبدئية الموصى بها (50% أولاً)
                    </div>
                    <div className="ltr-num text-3xl font-extrabold text-brand-700 dark:text-brand-300">
                      {bicarbOutcome.result.initialHalfDoseMeq}{' '}
                      <span className="text-sm font-semibold opacity-75">mEq</span>
                    </div>
                    <div className="text-sm font-bold text-brand-800 dark:text-brand-200 pt-1">
                      ≈ <span className="ltr-num">{bicarbOutcome.result.initialHalfAmpoules}</span> أمبول
                      (<span className="ltr-num">{bicarbOutcome.result.ampouleSizeMl} mL</span>)
                    </div>
                  </div>
                </div>

                <div className="ltr-field text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 rounded-xl px-3.5 py-2 border border-slate-200 dark:border-slate-800">
                  Deficit = {bicarbOutcome.result.formulaDisplay}
                </div>
              </div>
            )}

            {/* Safety Warning */}
            <div className="rounded-2xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
                <strong className="font-bold">إرشادات الأمان الإكلينيكي:</strong> يُفضّل إعطاء 50%
                من العجز المحسوب ببطء وإعادة تقييم غازات الدم قبل استكمال الجرعة، مع المتابعة الدقيقة
                لمستوى البوتاسيوم (<span className="ltr-field font-semibold">K⁺</span>)، والكالسيوم
                المتأين (<span className="ltr-field font-semibold">Ionized Ca²⁺</span>)، وحالة
                السوائل (<span className="ltr-field font-semibold">Volume Status</span>) لتجنب زيادة
                الأحمال أو الوذمة الرئوية.
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};
