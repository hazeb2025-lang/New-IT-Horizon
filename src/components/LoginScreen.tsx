import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { AuthRole, AuthSession } from '../types/auth';
import { FAST_TRANSITION, SETTLE_EASE } from '../utils/motionPresets';
import { AcademicBannerArt } from './AcademicBannerArt';

interface LoginScreenProps {
  isDark: boolean;
  onToggleDark: () => void;
  onAuthenticated: (session: AuthSession) => void;
}

type SupervisorMode = 'env' | 'claimed' | 'unclaimed';

const BIDI_OR_ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanInput(value: string): string {
  return value.replace(BIDI_OR_ZERO_WIDTH_RE, '').trim();
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  isDark,
  onToggleDark,
  onAuthenticated,
}) => {
  const [role, setRole] = useState<AuthRole>('student');

  // Student fields
  const [username, setUsername] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showStudentPass, setShowStudentPass] = useState(false);

  // Supervisor fields
  const [supervisorMode, setSupervisorMode] = useState<SupervisorMode>('claimed');
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [supervisorEmail, setSupervisorEmail] = useState('');
  const [supervisorDisplayName, setSupervisorDisplayName] = useState('');
  const [supervisorPassword, setSupervisorPassword] = useState('');
  const [supervisorConfirmPassword, setSupervisorConfirmPassword] = useState('');
  const [showSupervisorPass, setShowSupervisorPass] = useState(false);
  const [showSupervisorHelp, setShowSupervisorHelp] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { supervisorMode?: SupervisorMode } | null) => {
        if (!active) return;
        if (data?.supervisorMode) {
          setSupervisorMode(data.supervisorMode);
        }
        setStatusLoaded(true);
      })
      .catch(() => {
        if (active) {
          setSupervisorMode('claimed');
          setStatusLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRoleSwitch = (nextRole: AuthRole) => {
    setRole(nextRole);
    setError(null);
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUser = cleanInput(username).replace(/\s+/g, ' ');
    if (!trimmedUser || !studentPassword) {
      setError('يرجى إدخال اسم المستخدم وكلمة المرور.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/student/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: trimmedUser,
          password: studentPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        token?: string;
        user?: AuthSession['user'];
      };

      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'تعذر تسجيل الدخول. تحقق من البيانات وحاول مرة أخرى.');
        return;
      }

      onAuthenticated({ token: data.token, user: data.user });
    } catch {
      setError('تعذر الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSupervisorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = cleanInput(supervisorEmail).toLowerCase();
    if (!trimmedEmail || !supervisorPassword) {
      setError('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح (مثال: name@domain.com).');
      return;
    }

    const isClaimFlow = supervisorMode === 'unclaimed';
    if (isClaimFlow) {
      if (supervisorPassword.length < 8) {
        setError('كلمة مرور المشرف يجب أن تتكون من 8 أحرف على الأقل.');
        return;
      }
      if (supervisorPassword !== supervisorConfirmPassword) {
        setError('كلمتا المرور غير متطابقتين.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = isClaimFlow
        ? '/api/auth/supervisor/claim'
        : '/api/auth/supervisor/login';
      const payload = isClaimFlow
        ? {
            email: trimmedEmail,
            displayName: cleanInput(supervisorDisplayName) || 'المشرف الأكاديمي',
            password: supervisorPassword,
          }
        : {
            email: trimmedEmail,
            password: supervisorPassword,
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        token?: string;
        user?: AuthSession['user'];
      };

      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'بيانات دخول المشرف غير صحيحة.');
        return;
      }

      onAuthenticated({ token: data.token, user: data.user });
    } catch {
      setError('تعذر الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col relative">
      {/* Floating App Theme Toggle */}
      <div className="fixed top-4 left-4 z-30">
        <motion.button
          type="button"
          onClick={onToggleDark}
          whileTap={{ scale: 0.96 }}
          aria-label={isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
          className="min-w-[44px] min-h-[44px] px-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-sm inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
        >
          {isDark ? (
            <>
              <Sun className="w-4 h-4 text-amber-500" aria-hidden="true" />
              <span className="hidden sm:inline">نهاري</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-sky-700" aria-hidden="true" />
              <span className="hidden sm:inline">ليلي</span>
            </>
          )}
        </motion.button>
      </div>

      {/* Native-App Full-Viewport Auth Experience */}
      <main className="flex-1 flex items-center justify-center sm:p-6 lg:p-10 bg-it-grid">
        <div className="w-full min-h-screen sm:min-h-0 sm:max-w-5xl grid grid-cols-1 lg:grid-cols-12 sm:rounded-3xl overflow-hidden bg-white dark:bg-slate-900 sm:border sm:border-slate-200/80 dark:sm:border-slate-800 sm:shadow-xl items-stretch">
          {/* Signature Madrasati Emerald-Teal App Hero with Diagonal White Cut */}
          <motion.section
            aria-label="بوابة الدخول الرئيسية"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: SETTLE_EASE }}
            className="lg:col-span-5 bg-madrasati-header text-white relative flex flex-col justify-between p-6 sm:p-8 pb-16 sm:pb-20 overflow-hidden"
          >
            <div className="relative z-10 text-center space-y-3 pt-4">
              <div className="mx-auto w-28 sm:w-36">
                <AcademicBannerArt className="w-full h-auto" />
              </div>

              <div className="space-y-1">
                <h1 dir="ltr" className="text-2xl sm:text-3xl font-bold text-white tracking-wider">
                  IT HORIZON
                </h1>
                <p className="text-xs sm:text-sm text-white/85 font-medium">
                  تطبيق الخطة الدراسية والمقررات والجداول
                </p>
              </div>
            </div>

            {/* Translucent Role Switcher Pills Matching Madrasati Login Screen */}
            <div className="relative z-10 space-y-3 my-6">
              <button
                type="button"
                onClick={() => handleRoleSwitch('student')}
                aria-pressed={role === 'student'}
                className={`w-full min-h-[48px] px-4 py-3 rounded-2xl border flex items-center justify-center gap-3 text-sm font-bold transition-all ${
                  role === 'student'
                    ? 'bg-white text-[#00695c] border-white shadow-md scale-[1.01]'
                    : 'bg-white/14 text-white border-white/30 hover:bg-white/22'
                }`}
              >
                <GraduationCap className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>تسجيل دخول الطلاب</span>
              </button>

              <button
                type="button"
                onClick={() => handleRoleSwitch('supervisor')}
                aria-pressed={role === 'supervisor'}
                className={`w-full min-h-[48px] px-4 py-3 rounded-2xl border flex items-center justify-center gap-3 text-sm font-bold transition-all ${
                  role === 'supervisor'
                    ? 'bg-white text-[#00695c] border-white shadow-md scale-[1.01]'
                    : 'bg-white/14 text-white border-white/30 hover:bg-white/22'
                }`}
              >
                <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>تسجيل دخول المشرف</span>
              </button>
            </div>

            <div className="relative z-10 grid grid-cols-3 gap-2 text-center text-[11px] text-white/85 pt-2 border-t border-white/15">
              <div className="flex flex-col items-center gap-1">
                <BookOpen className="w-4 h-4 text-amber-300" aria-hidden="true" />
                <span>النظرية</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Monitor className="w-4 h-4 text-amber-300" aria-hidden="true" />
                <span>العملية</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <CalendarDays className="w-4 h-4 text-amber-300" aria-hidden="true" />
                <span>جدولي</span>
              </div>
            </div>

            {/* Diagonal White Bottom Cut */}
            <svg
              viewBox="0 0 400 44"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 right-0 w-full h-10 text-white dark:text-slate-900"
            >
              <polygon points="0,44 400,6 400,44" fill="currentColor" />
            </svg>
          </motion.section>

          {/* Clean App Sign-In Form Sheet */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.05, ease: SETTLE_EASE }}
            className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-5 bg-white dark:bg-slate-900"
          >
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                {role === 'student' ? 'دخول الطالب' : 'دخول المشرف الأكاديمي'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {role === 'student'
                  ? 'أدخل بيانات حسابك للوصول إلى مقرراتك وجدولك وملاحظاتك.'
                  : 'أدخل بيانات المشرف لإدارة المقررات والجداول وحسابات الطلاب.'}
              </p>
            </div>

            <AnimatePresence initial={false}>
              {error && (
                <motion.div
                  key="login-error"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={FAST_TRANSITION}
                  role="alert"
                  className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait" initial={false}>
              {role === 'student' ? (
                <motion.form
                  key="student-form-login"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={FAST_TRANSITION}
                  onSubmit={handleStudentSubmit}
                  noValidate
                  className="space-y-4"
                >
                  <div>
                    <label
                      htmlFor="student-username"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      اسم المستخدم *
                    </label>
                    <div className="relative">
                      <User
                        className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="student-username"
                        type="text"
                        dir="auto"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="student_it أو اسم الطالب"
                        className="w-full min-h-[44px] pr-10 pl-3 py-2.5 text-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="student-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      كلمة المرور *
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="student-password"
                        type={showStudentPass ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="current-password"
                        value={studentPassword}
                        onChange={(e) => setStudentPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[44px] font-mono pr-10 pl-11 py-2.5 text-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStudentPass((v) => !v)}
                        aria-label={showStudentPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showStudentPass ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <motion.button
                    type="submit"
                    disabled={submitting}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.99 }}
                    className="w-full min-h-[48px] py-3 px-4 text-sm font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-2xl shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    {submitting ? 'جاري التحقق...' : 'دخول الطالب'}
                  </motion.button>

                  <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                    يتم إضافة وتفعيل حسابات الطلاب من قِبل المشرف الأكاديمي فقط.
                  </p>
                </motion.form>
              ) : (
                <motion.form
                  key="supervisor-form"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={FAST_TRANSITION}
                  onSubmit={handleSupervisorSubmit}
                  noValidate
                  className="space-y-4"
                >
                  {supervisorMode === 'unclaimed' && (
                    <div className="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 text-xs text-sky-900 dark:text-sky-200 leading-relaxed space-y-1">
                      <p className="font-semibold">إعداد حساب المشرف لأول مرة</p>
                      <p>
                        أنشئ البريد الإلكتروني وكلمة مرور المشرف لحماية صلاحيات الإشراف وإدارة البوابة.
                      </p>
                    </div>
                  )}

                  {supervisorMode === 'unclaimed' && (
                    <div>
                      <label
                        htmlFor="supervisor-display-name"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        اسم المشرف (اختياري)
                      </label>
                      <input
                        id="supervisor-display-name"
                        type="text"
                        value={supervisorDisplayName}
                        onChange={(e) => setSupervisorDisplayName(e.target.value)}
                        placeholder="المشرف الأكاديمي"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="supervisor-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      البريد الإلكتروني للمشرف *
                    </label>
                    <div className="relative">
                      <Mail
                        className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="supervisor-email"
                        type="email"
                        dir="ltr"
                        autoComplete="email"
                        value={supervisorEmail}
                        onChange={(e) => setSupervisorEmail(e.target.value)}
                        placeholder="supervisor@university.edu"
                        className="w-full min-h-[44px] font-mono pr-10 pl-3 py-2.5 text-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="supervisor-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      كلمة المرور *
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="supervisor-password"
                        type={showSupervisorPass ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete={
                          supervisorMode === 'unclaimed'
                            ? 'new-password'
                            : 'current-password'
                        }
                        value={supervisorPassword}
                        onChange={(e) => setSupervisorPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[44px] font-mono pr-10 pl-11 py-2.5 text-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSupervisorPass((v) => !v)}
                        aria-label={showSupervisorPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showSupervisorPass ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {supervisorMode === 'unclaimed' && (
                    <div>
                      <label
                        htmlFor="supervisor-confirm-password"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        تأكيد كلمة مرور المشرف *
                      </label>
                      <input
                        id="supervisor-confirm-password"
                        type={showSupervisorPass ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="new-password"
                        value={supervisorConfirmPassword}
                        onChange={(e) => setSupervisorConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[44px] font-mono px-3.5 py-2.5 text-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        8 أحرف على الأقل لحماية صلاحيات المشرف.
                      </p>
                    </div>
                  )}

                  <motion.button
                    type="submit"
                    disabled={submitting || !statusLoaded}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.99 }}
                    className="w-full min-h-[48px] py-3 px-4 text-sm font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-2xl shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    {submitting
                      ? 'جاري التحقق...'
                      : !statusLoaded
                        ? 'جاري تجهيز بوابة المشرف...'
                        : supervisorMode === 'unclaimed'
                          ? 'تفعيل حساب المشرف والدخول'
                          : 'دخول المشرف'}
                  </motion.button>

                  {supervisorMode !== 'unclaimed' && (
                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        onClick={() => setShowSupervisorHelp((v) => !v)}
                        className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
                      >
                        {showSupervisorHelp
                          ? 'إخفاء تعليمات إعادة إنشاء دخول المشرف'
                          : 'هل نسيت بيانات المشرف أو تريد إعادة إنشائها؟'}
                      </button>
                      {showSupervisorHelp && (
                        <div className="mt-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-right text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5">
                          {supervisorMode === 'env' ? (
                            <>
                              <p className="font-semibold text-slate-800 dark:text-slate-100">
                                حساب المشرف مضبوط حالياً عبر إعدادات الأسرار (Secrets)
                              </p>
                              <p>
                                لإعادة إنشاء البريد وكلمة المرور من شاشة التطبيق مباشرة، افتح{' '}
                                <strong>Settings &rarr; Secrets</strong> واحذف قيمتي{' '}
                                <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                                  SUPERVISOR_EMAIL
                                </span>{' '}
                                و{' '}
                                <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                                  SUPERVISOR_PASSWORD
                                </span>{' '}
                                (أو عدّلهما مباشرة هناك).
                              </p>
                            </>
                          ) : (
                            <p>
                              تم إعداد حساب مشرف مسبقاً على الخادم. إذا نسيت البريد أو كلمة المرور
                              المسجلة، يمكنك تعيين{' '}
                              <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                                SUPERVISOR_EMAIL
                              </span>{' '}
                              و{' '}
                              <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                                SUPERVISOR_PASSWORD
                              </span>{' '}
                              في إعدادات الأسرار (Secrets) لتحديث الدخول فوراً.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </motion.form>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
