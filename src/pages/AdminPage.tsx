import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  CheckCircle2,
  Download,
  RotateCcw,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useDepartment } from '../contexts/DepartmentContext';
import {
  deleteUserProfileAdmin,
  exportFullDepartmentBackup,
  saveDepartmentWards,
  subscribeAllUsers,
  updateUserRole,
  updateUserStatus
} from '../services/firestoreService';
import { UserProfile } from '../types';
import { DEFAULT_WARDS } from '../utils/constants';
import { getCairoDateString } from '../utils/cairoTime';
import { normalizeWardName } from '../utils/wards';
import { Modal } from '../components/Modal';

export const AdminPage: React.FC = () => {
  const { profile, isAdmin } = useAuth();
  const { wards } = useDepartment();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);

  const [editableWards, setEditableWards] = useState<string[]>(wards);
  const [newWard, setNewWard] = useState('');
  const [savingWards, setSavingWards] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setEditableWards(wards);
  }, [wards]);

  useEffect(() => {
    if (!isAdmin) return;
    const unsub = subscribeAllUsers(
      (list) => {
        setUsers(list);
        setLoadingUsers(false);
      },
      () => setLoadingUsers(false)
    );
    return () => unsub();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
        <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
          هذه الصفحة مخصصة لإدارة القسم فقط.
        </p>
      </div>
    );
  }

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const pendingUsers = users.filter((u) => u.status === 'pending');
  const managedUsers = users.filter((u) => u.status !== 'pending');

  const handleUserStatus = async (uid: string, status: UserProfile['status'], msg: string) => {
    if (busyUid) return;
    setBusyUid(uid);
    try {
      await updateUserStatus(uid, status);
      showToast('ok', msg);
    } catch {
      showToast('err', 'تعذر تحديث حالة الحساب.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleUserRole = async (uid: string, role: UserProfile['role'], msg: string) => {
    if (busyUid) return;
    setBusyUid(uid);
    try {
      await updateUserRole(uid, role);
      showToast('ok', msg);
    } catch {
      showToast('err', 'تعذر تحديث الصلاحية.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!userToDelete || busyUid) return;
    const target = userToDelete;
    setBusyUid(target.uid);
    try {
      await deleteUserProfileAdmin(target.uid);
      setUserToDelete(null);
      showToast('ok', `تم حذف حساب ${target.displayName} من سجلات القسم نهائياً.`);
    } catch {
      showToast('err', 'تعذر حذف المستخدم. تأكد من نشر قواعد Firestore المحدثة.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleAddWard = () => {
    const clean = normalizeWardName(newWard);
    if (!clean) return;
    if (editableWards.includes(clean)) {
      showToast('err', 'هذا القسم موجود بالفعل في القائمة.');
      return;
    }
    setEditableWards([...editableWards, clean]);
    setNewWard('');
  };

  const moveWard = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= editableWards.length) return;
    const copy = [...editableWards];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setEditableWards(copy);
  };

  const removeWard = (idx: number) => {
    if (editableWards.length <= 1) {
      showToast('err', 'يجب الإبقاء على قسم واحد على الأقل.');
      return;
    }
    setEditableWards(editableWards.filter((_, i) => i !== idx));
  };

  const handleSaveWards = async () => {
    if (savingWards || !profile) return;
    setSavingWards(true);
    try {
      await saveDepartmentWards(editableWards, profile.displayName);
      showToast('ok', 'تم حفظ قائمة الأقسام والعنايات بنجاح.');
    } catch {
      showToast('err', 'تعذر حفظ قائمة الأقسام.');
    } finally {
      setSavingWards(false);
    }
  };

  const handleExportJson = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const payload = await exportFullDepartmentBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mahalla-nephro-backup-${getCairoDateString()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('ok', 'تم تحميل النسخة الاحتياطية الكاملة (JSON) بنجاح.');
    } catch {
      showToast('err', 'تعذر تصدير النسخة الاحتياطية.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-brand-700 dark:text-brand-400" />
            إدارة القسم
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            إدارة طلبات الانضمام، صلاحيات الأطباء، قائمة العنايات والأقسام، والنسخ الاحتياطي.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportJson}
          disabled={exporting}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold shadow-soft transition"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'جاري تجهيز النسخة...' : 'نسخة احتياطية JSON'}
        </button>
      </div>

      {toast && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-semibold border ${
            toast.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
              : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Pending Join Requests */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            طلبات الانضمام المعلّقة
          </h2>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            {pendingUsers.length}
          </span>
        </div>

        <div className="p-4">
          {loadingUsers ? (
            <p className="text-sm text-slate-500 text-center py-4">جاري التحميل...</p>
          ) : pendingUsers.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
              لا توجد طلبات انضمام جديدة حالياً.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pendingUsers.map((u) => (
                <div
                  key={u.uid}
                  className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{u.displayName}</div>
                    <div className="ltr-field text-xs text-slate-500 dark:text-slate-400">
                      @{u.username}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => handleUserStatus(u.uid, 'approved', `تم قبول ${u.displayName}`)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      قبول
                    </button>
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => handleUserStatus(u.uid, 'rejected', `تم رفض طلب ${u.displayName}`)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold transition"
                    >
                      <UserX className="w-4 h-4" />
                      رفض
                    </button>
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => setUserToDelete(u)}
                      title="حذف المستخدم"
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 text-xs font-bold transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Approved & Managed Doctors */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-700 dark:text-brand-400" />
            أطباء القسم وصلاحيات الإدارة
          </h2>
          <span className="text-xs font-semibold text-slate-500">{managedUsers.length} حساب</span>
        </div>

        <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
          {managedUsers.map((u) => {
            const isSelf = u.uid === profile?.uid;
            const isUserAdmin = u.role === 'admin';
            const isUserApproved = u.status === 'approved';
            return (
              <div
                key={u.uid}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {u.displayName}
                    </span>
                    {isSelf && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        أنت
                      </span>
                    )}
                    {isUserAdmin && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-100 dark:bg-brand-900/50 text-brand-800 dark:text-brand-300">
                        أدمن
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isUserApproved
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}
                    >
                      {u.status === 'approved'
                        ? 'مفعّل'
                        : u.status === 'disabled'
                        ? 'معطّل'
                        : 'مرفوض'}
                    </span>
                  </div>
                  <div className="ltr-field text-xs text-slate-500 dark:text-slate-400">
                    @{u.username}
                  </div>
                </div>

                {!isSelf && (
                  <div className="flex flex-wrap items-center gap-2">
                    {isUserApproved && (
                      <button
                        type="button"
                        disabled={busyUid === u.uid}
                        onClick={() =>
                          handleUserRole(
                            u.uid,
                            isUserAdmin ? 'member' : 'admin',
                            isUserAdmin
                              ? `تم إلغاء صلاحية الأدمن عن ${u.displayName}`
                              : `تمت ترقية ${u.displayName} إلى أدمن`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-brand-300 dark:border-brand-800 text-brand-800 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-950/50 text-xs font-bold transition disabled:opacity-50"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        {isUserAdmin ? 'إلغاء الأدمن' : 'ترقية لأدمن'}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() =>
                        handleUserStatus(
                          u.uid,
                          isUserApproved ? 'disabled' : 'approved',
                          isUserApproved
                            ? `تم تعطيل حساب ${u.displayName}`
                            : `تم تفعيل حساب ${u.displayName}`
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition disabled:opacity-50 ${
                        isUserApproved
                          ? 'border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                          : 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                      }`}
                    >
                      {isUserApproved ? 'تعطيل الحساب' : 'تفعيل الحساب'}
                    </button>

                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => setUserToDelete(u)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      حذف المستخدم
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Custom Wards / ICUs Settings */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-brand-700 dark:text-brand-400" />
            إدارة الأقسام والعنايات (Wards / ICUs)
          </h2>
          <button
            type="button"
            onClick={() => setEditableWards(DEFAULT_WARDS)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700 dark:hover:text-brand-400"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            استعادة القائمة الافتراضية
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={newWard}
              onChange={(e) => setNewWard(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddWard();
                }
              }}
              placeholder="أضف اسماً لقسم أو عناية جديدة (مثال: عناية الصدرية)"
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button
              type="button"
              onClick={handleAddWard}
              className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-bold hover:opacity-90 transition shrink-0"
            >
              إضافة
            </button>
          </div>

          <div className="space-y-2">
            {editableWards.map((ward, idx) => (
              <div
                key={`${ward}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3.5 py-2.5"
              >
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {ward}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveWard(idx, -1)}
                    disabled={idx === 0}
                    aria-label="تحريك لأعلى"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWard(idx, 1)}
                    disabled={idx === editableWards.length - 1}
                    aria-label="تحريك لأسفل"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeWard(idx)}
                    aria-label="حذف القسم"
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleSaveWards}
              disabled={savingWards}
              className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold shadow-soft transition"
            >
              {savingWards ? 'جاري الحفظ...' : 'حفظ قائمة الأقسام'}
            </button>
          </div>
        </div>
      </section>

      {/* Delete User Confirmation Modal */}
      <Modal
        open={Boolean(userToDelete)}
        onClose={() => setUserToDelete(null)}
        title="تأكيد حذف المستخدم نهائياً"
        maxWidthClass="max-w-md"
      >
        {userToDelete && (
          <div className="space-y-4">
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 space-y-1.5">
              <div className="text-sm font-extrabold text-rose-900 dark:text-rose-200">
                {userToDelete.displayName}{' '}
                <span className="ltr-field text-xs font-semibold text-rose-700 dark:text-rose-300">
                  (@{userToDelete.username})
                </span>
              </div>
              <p className="text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                سيؤدي هذا الإجراء إلى حذف المستخدم نهائياً من سجلات القسم ومنعه من الدخول للتطبيق فوراً.
              </p>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
              ملاحظة: في حال الحاجة مستقبلاً لإعادة تسجيل نفس اسم المستخدم بالضبط، يمكن مسح الحساب من لوحة{' '}
              <span dir="ltr" className="ltr-field font-bold">
                Firebase Authentication
              </span>
              .
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busyUid === userToDelete.uid}
                onClick={handleConfirmDeleteUser}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold transition"
              >
                <Trash2 className="w-4 h-4" />
                {busyUid === userToDelete.uid ? 'جاري الحذف...' : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
