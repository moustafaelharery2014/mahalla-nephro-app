import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DocumentSnapshot } from 'firebase/firestore';
import { Archive, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  fetchArchivedPatientsPage,
  hardDeletePatientAdmin
} from '../services/firestoreService';
import { ArchiveOutcome, Patient } from '../types';
import { ADMISSION_TYPE_META, ARCHIVE_OUTCOMES } from '../utils/constants';
import { formatDateArabic, formatTimestampCairo } from '../utils/cairoTime';
import { useAuth } from '../contexts/AuthContext';

export const ArchivePage: React.FC = () => {
  const { isAdmin } = useAuth();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [lastDoc, setLastDoc] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<ArchiveOutcome | 'ALL'>('ALL');

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchArchivedPatientsPage(null, 20);
      setPatients(res.patients);
      setLastDoc(res.lastDoc);
      setHasMore(res.hasMore);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleLoadMore = async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchArchivedPatientsPage(lastDoc, 20);
      setPatients((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const uniqueNew = res.patients.filter((p) => !seen.has(p.id));
        return [...prev, ...uniqueNew];
      });
      setLastDoc(res.lastDoc);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleHardDelete = async (p: Patient) => {
    if (!isAdmin || deletingId) return;
    const ok = window.confirm(
      `حذف نهائي لملف المريض "${p.name}" وجميع متابعاته وأدويته ومعامله؟ لا يمكن التراجع.`
    );
    if (!ok) return;
    setDeletingId(p.id);
    try {
      await hardDeletePatientAdmin(p.id);
      setPatients((prev) => prev.filter((item) => item.id !== p.id));
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      if (outcomeFilter !== 'ALL' && p.archiveOutcome !== outcomeFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.provisionalDiagnosis} ${p.archiveOutcome ?? ''} ${p.ward} ${p.bedOrRoom ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [patients, search, outcomeFilter]);

  const outcomeBadgeClass = (outcome?: ArchiveOutcome) => {
    switch (outcome) {
      case 'خرج':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
      case 'تحويل':
        return 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800';
      case 'وفاة':
        return 'bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
      default:
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Archive className="w-6 h-6 text-brand-700 dark:text-brand-400" />
            أرشيف المرضى
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            يتم تحميل الحالات المؤرشفة عند الطلب فقط (20 حالة في كل دفعة) للحفاظ على سرعة التطبيق.
          </p>
        </div>

        <button
          type="button"
          onClick={loadInitial}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          تحديث القائمة
        </button>
      </div>

      {/* Search & Outcome Filters */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو القسم / العناية أو التشخيص أو النتيجة..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pr-10 pl-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setOutcomeFilter('ALL')}
            className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
              outcomeFilter === 'ALL'
                ? 'bg-brand-700 text-white border-brand-700'
                : 'text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            الكل ({patients.length})
          </button>
          {ARCHIVE_OUTCOMES.map((out) => (
            <button
              key={out}
              type="button"
              onClick={() => setOutcomeFilter(out)}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                outcomeFilter === out
                  ? 'bg-brand-700 text-white border-brand-700'
                  : 'text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              {out}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
            لا توجد حالات مؤرشفة مطابقة للبحث.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <Link
                to={`/patients/${p.id}`}
                state={{ from: '/archive' }}
                className="flex-1 min-w-0 space-y-1.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-extrabold text-slate-900 dark:text-white hover:text-brand-700 dark:hover:text-brand-400 transition">
                    {p.name}
                  </span>
                  {p.archiveOutcome && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${outcomeBadgeClass(
                        p.archiveOutcome
                      )}`}
                    >
                      {p.archiveOutcome}
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      ADMISSION_TYPE_META[p.admissionType].badgeClass
                    }`}
                  >
                    {ADMISSION_TYPE_META[p.admissionType].shortLabel}
                  </span>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold">
                    {p.ward}
                    {p.bedOrRoom && (
                      <span className="font-semibold text-brand-700 dark:text-brand-400">
                        • {p.bedOrRoom}
                      </span>
                    )}
                  </span>
                  <span>•</span>
                  <span>دخول: {formatDateArabic(p.admissionDate)}</span>
                  {p.archivedAt && (
                    <>
                      <span>•</span>
                      <span>أرشفة: {formatTimestampCairo(p.archivedAt)}</span>
                    </>
                  )}
                </div>

                {p.provisionalDiagnosis && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-1">
                    {p.provisionalDiagnosis}
                  </p>
                )}
              </Link>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/patients/${p.id}`}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-950/50 text-slate-800 dark:text-slate-100 text-xs font-bold transition"
                >
                  فتح الملف
                </Link>
                {isAdmin && (
                  <button
                    type="button"
                    disabled={deletingId === p.id}
                    onClick={() => handleHardDelete(p)}
                    title="حذف نهائي (أدمن)"
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="px-6 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold shadow-soft transition"
              >
                {loadingMore ? 'جاري التحميل...' : 'تحميل المزيد (20 حالة)'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
