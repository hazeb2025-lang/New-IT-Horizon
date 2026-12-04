import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { RegisteredStudentSummary } from '../types/auth';
import { BACKDROP_TRANSITION, MODAL_TRANSITION } from '../utils/motionPresets';

interface SupervisorStudentsModalProps {
  isOpen: boolean;
  token: string;
  onClose: () => void;
  onUnauthorized?: () => void;
}

export const SupervisorStudentsModal: React.FC<SupervisorStudentsModalProps> = ({
  isOpen,
  token,
  onClose,
  onUnauthorized,
}) => {
  const [students, setStudents] = useState<RegisteredStudentSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [savingReset, setSavingReset] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    setConfirmDeleteId(null);
    setResetId(null);
    setResetPassword('');
    setShowAddForm(false);
    setNewUsername('');
    setNewDisplayName('');
    setNewPassword('');

    fetch('/api/supervisor/students', {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Requested-With': 'XMLHttpRequest',
      },
    })
      .then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          throw new Error('انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.');
        }
        const data = (await res.json().catch(() => ({}))) as {
          students?: RegisteredStudentSummary[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'تعذر تحميل قائمة الطلاب.');
        }
        return data.students || [];
      })
      .then((list) => {
        if (active) setStudents(list);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'تعذر تحميل قائمة الطلاب.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, token]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedDisplay = newDisplayName.trim();
    const trimmedUser = newUsername.trim();
    if (trimmedDisplay.length < 2) {
      setError('يرجى إدخال اسم الطالب الكامل (حرفان على الأقل).');
      return;
    }
    if (trimmedUser.length < 2) {
      setError('يرجى إدخال اسم مستخدم صحيح للطالب (حرفان على الأقل).');
      return;
    }
    if (newPassword.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/supervisor/students', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          username: trimmedUser,
          displayName: trimmedDisplay,
          password: newPassword,
        }),
      });
      if (res.status === 401) {
        onUnauthorized?.();
        throw new Error('انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.');
      }
      const data = (await res.json().catch(() => ({}))) as {
        student?: RegisteredStudentSummary;
        error?: string;
      };
      if (!res.ok || !data.student) {
        throw new Error(data.error || 'تعذر إنشاء حساب الطالب.');
      }
      setStudents((prev) => [...prev, data.student!]);
      setNewUsername('');
      setNewDisplayName('');
      setNewPassword('');
      setShowAddForm(false);
      setSuccessMsg(`تمت إضافة حساب الطالب "${data.student.displayName}" بنجاح.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء حساب الطالب.');
    } finally {
      setCreating(false);
    }
  };

  const handleResetPassword = async (id: string, displayName: string) => {
    setError(null);
    setSuccessMsg(null);
    if (resetPassword.length < 6) {
      setError('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.');
      return;
    }
    setSavingReset(true);
    try {
      const res = await fetch(`/api/supervisor/students/${encodeURIComponent(id)}/password`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ password: resetPassword }),
      });
      if (res.status === 401) {
        onUnauthorized?.();
        throw new Error('انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.');
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'تعذر تحديث كلمة المرور.');
      }
      setResetId(null);
      setResetPassword('');
      setSuccessMsg(`تم تحديث كلمة مرور الطالب "${displayName}" بنجاح.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور.');
    } finally {
      setSavingReset(false);
    }
  };

  const handleDeleteStudent = async (id: string) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/supervisor/students/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (res.status === 401) {
        onUnauthorized?.();
        throw new Error('انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.');
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'تعذر حذف حساب الطالب.');
      }
      setStudents((prev) => prev.filter((s) => s.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف حساب الطالب.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="supervisor-students-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={MODAL_TRANSITION}
            className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden"
          >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="supervisor-students-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              إدارة حسابات الطلاب المسجلين
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              إجمالي الطلاب المسجلين:{' '}
              <strong className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                {students.length}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setShowAddForm((v) => !v);
                setError(null);
                setSuccessMsg(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showAddForm ? 'إلغاء الإضافة' : 'إضافة طالب'}</span>
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleCreateStudent}
              noValidate
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                إنشاء حساب طالب جديد (بصلاحية المشرف فقط)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="supervisor-add-student-name"
                    className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
                  >
                    اسم الطالب الكامل
                  </label>
                  <input
                    id="supervisor-add-student-name"
                    type="text"
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    placeholder="مثال: أحمد محمد"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="supervisor-add-student-username"
                    className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
                  >
                    اسم المستخدم للدخول
                  </label>
                  <input
                    id="supervisor-add-student-username"
                    type="text"
                    dir="ltr"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="ahmed.2025"
                    className="w-full font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
                <div className="flex-1">
                  <label
                    htmlFor="supervisor-add-student-password"
                    className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
                  >
                    كلمة المرور الأولية (6 أحرف فأكثر)
                  </label>
                  <input
                    id="supervisor-add-student-password"
                    type="password"
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  {creating ? 'جاري الإنشاء...' : 'حفظ وإضافة الطالب'}
                </button>
              </div>
            </form>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {loading ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
              جاري تحميل حسابات الطلاب...
            </p>
          ) : students.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <Users
                className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                لا توجد حسابات طلاب مسجلة حالياً.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                أضف حسابات الطلاب مباشرة من هنا ليتمكنوا من تسجيل الدخول.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              {students.map((stu) => (
                <li
                  key={stu.id}
                  className="p-3.5 bg-white dark:bg-slate-900 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {stu.displayName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        @{stu.username} ·{' '}
                        <span className="tabular-nums">
                          {stu.createdAt.slice(0, 10)}
                        </span>
                      </p>
                    </div>

                    {confirmDeleteId === stu.id ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(stu.id)}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                        >
                          تأكيد
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setResetId(resetId === stu.id ? null : stu.id);
                            setResetPassword('');
                            setConfirmDeleteId(null);
                          }}
                          title={`إعادة تعيين كلمة مرور ${stu.displayName}`}
                          aria-label={`إعادة تعيين كلمة مرور ${stu.displayName}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-sky-600 dark:text-slate-500 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors"
                        >
                          <KeyRound className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(stu.id);
                            setResetId(null);
                          }}
                          aria-label={`حذف حساب ${stu.displayName}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  {resetId === stu.id && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="password"
                        dir="ltr"
                        value={resetPassword}
                        onChange={(e) => setResetPassword(e.target.value)}
                        placeholder="كلمة المرور الجديدة (6+ أحرف)"
                        className="flex-1 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                      <button
                        type="button"
                        disabled={savingReset}
                        onClick={() => handleResetPassword(stu.id, stu.displayName)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                      >
                        {savingReset ? 'حفظ...' : 'تعيين'}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
