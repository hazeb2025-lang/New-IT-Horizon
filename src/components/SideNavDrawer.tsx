import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  GraduationCap,
  LayoutGrid,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types/course';
import { AuthUser } from '../types/auth';
import { BACKDROP_TRANSITION, SETTLE_EASE, TAB_SPRING } from '../utils/motionPresets';

interface SideNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isDark: boolean;
  onToggleDark: () => void;
  onOpenAddCourse?: () => void;
  onOpenStudentsModal?: () => void;
  onResetPlan?: () => void;
  onLogout: () => void;
}

export const SideNavDrawer: React.FC<SideNavDrawerProps> = ({
  isOpen,
  onClose,
  user,
  activeTab,
  onSelectTab,
  isDark,
  onToggleDark,
  onOpenAddCourse,
  onOpenStudentsModal,
  onResetPlan,
  onLogout,
}) => {
  const isSupervisor = user.role === 'supervisor';
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'all', label: 'مقرراتي (جميع المقررات)', icon: <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" /> },
    { id: 'theoretical', label: 'المواد النظرية', icon: <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" /> },
    { id: 'practical', label: 'المواد العملية', icon: <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" /> },
    { id: 'schedule', label: 'جدولي الأسبوعي', icon: <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" /> },
    { id: 'exams', label: 'التقويم والاختبارات', icon: <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" /> },
    { id: 'analytics', label: 'إحصائيات التقدم والمعدل', icon: <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" /> },
  ];

  const handleNavClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-start p-2.5 sm:p-3"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة الجانبية"
        >
          {/* Softly dimmed backdrop so content refracts cleanly through the glassy sidebar */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={prefersReducedMotion ? { duration: 0.01 } : BACKDROP_TRANSITION}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/32 dark:bg-slate-950/54 backdrop-blur-[3px]"
            aria-hidden="true"
          />

          {/* Floating Frosted Liquid-Glass Sidebar */}
          <motion.aside
            initial={prefersReducedMotion ? { opacity: 0 } : { x: '105%', opacity: 0.7 }}
            animate={{ x: 0, opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: '105%', opacity: 0.7 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { duration: 0.24, ease: SETTLE_EASE }
            }
            className="relative z-10 w-[82vw] max-w-[316px] h-full rounded-3xl backdrop-blur-2xl backdrop-saturate-150 bg-white/76 dark:bg-[#091c1a]/74 text-slate-900 dark:text-white border border-white/85 dark:border-white/18 ring-1 ring-inset ring-white/60 dark:ring-white/10 shadow-[0_20px_50px_rgba(7,22,21,0.22)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.62)] flex flex-col overflow-hidden"
          >
            {/* Specular inner glass sheen layer */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-white/70 via-white/20 to-[#d2f3ee]/30 dark:from-white/12 dark:via-white/[0.03] dark:to-[#043e38]/25"
            />

            {/* Top Close & User Profile Header */}
            <div className="relative z-10 px-5 pt-5 pb-5 border-b border-slate-900/10 dark:border-white/12">
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق القائمة"
                className="absolute top-4 left-4 min-w-[40px] min-h-[40px] rounded-full bg-slate-900/5 hover:bg-slate-900/12 dark:bg-white/10 dark:hover:bg-white/20 border border-slate-900/10 dark:border-white/15 backdrop-blur-md flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-white"
              >
                <X className="w-5 h-5 text-slate-700 dark:text-white" />
              </button>

              <div className="flex flex-col items-center text-center pt-2 space-y-2.5">
                <div className="w-16 h-16 rounded-full bg-gradient-to-b from-[#169686] via-[#00796b] to-[#024c44] dark:from-[#167d70] dark:via-[#0d5a51] dark:to-[#063832] border border-white/70 dark:border-white/30 flex items-center justify-center shadow-[0_10px_24px_rgba(0,100,88,0.32),inset_0_1px_1px_rgba(255,255,255,0.45)]">
                  {isSupervisor ? (
                    <ShieldCheck className="w-8 h-8 text-white" aria-hidden="true" />
                  ) : (
                    <GraduationCap className="w-8 h-8 text-white" aria-hidden="true" />
                  )}
                </div>
                <div className="space-y-0.5 max-w-full px-4">
                  <p className="text-base font-bold text-slate-900 dark:text-white truncate">
                    {user.displayName}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-white/75 font-medium">
                    {isSupervisor ? 'مشرف أكاديمي · صلاحية كاملة' : 'طالب تقنية المعلومات (IT)'}
                  </p>
                </div>
              </div>
            </div>

            {/* Scrollable Navigation Links */}
            <nav className="relative z-10 flex-1 overflow-y-auto px-3 py-3 divide-y divide-slate-900/10 dark:divide-white/12">
              <div className="pb-2.5 space-y-1">
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`relative w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm transition-colors text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                        isActive
                          ? 'text-white font-bold'
                          : 'text-slate-700 dark:text-white/90 font-medium hover:bg-slate-900/6 dark:hover:bg-white/10'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="active-drawer-tab"
                          transition={prefersReducedMotion ? { duration: 0.01 } : TAB_SPRING}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-2xl bg-gradient-to-l from-[#149686] via-[#00796b] to-[#005f54] dark:from-[#167d70]/95 dark:via-[#0d5a51]/95 dark:to-[#073f38]/95 border border-white/40 dark:border-white/25 shadow-[0_8px_18px_rgba(0,100,88,0.28),inset_0_1px_1px_rgba(255,255,255,0.35)]"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-3 min-w-0">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Role & Utility Actions */}
              <div className="pt-2.5 space-y-1">
                {isSupervisor && onOpenAddCourse && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAddCourse();
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-white/90 hover:bg-slate-900/6 dark:hover:bg-white/10 transition-colors text-right"
                  >
                    <Plus className="w-4 h-4 shrink-0 text-[#00796b] dark:text-sky-300" aria-hidden="true" />
                    <span>إضافة مادة جديدة</span>
                  </button>
                )}

                {isSupervisor && onOpenStudentsModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenStudentsModal();
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-white/90 hover:bg-slate-900/6 dark:hover:bg-white/10 transition-colors text-right"
                  >
                    <Users className="w-4 h-4 shrink-0 text-[#00796b] dark:text-sky-300" aria-hidden="true" />
                    <span>إدارة حسابات الطلاب</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleDark}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-white/90 hover:bg-slate-900/6 dark:hover:bg-white/10 transition-colors text-right"
                >
                  {isDark ? (
                    <>
                      <Sun className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                      <span>الوضع النهاري</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4 text-[#00796b] shrink-0" aria-hidden="true" />
                      <span>الوضع الليلي</span>
                    </>
                  )}
                </button>

                {isSupervisor && onResetPlan && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onResetPlan();
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-white/85 hover:bg-slate-900/6 dark:hover:bg-white/10 transition-colors text-right"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0 text-[#00796b] dark:text-sky-300" aria-hidden="true" />
                    <span>إعادة ضبط الخطة</span>
                  </button>
                )}
              </div>
            </nav>

            {/* Drawer Footer Logout */}
            <div className="relative z-10 p-3 border-t border-slate-900/10 dark:border-white/12">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl flex items-center justify-center gap-2 text-sm font-semibold bg-red-500/10 hover:bg-red-500/18 dark:bg-white/10 dark:hover:bg-red-500/25 text-red-700 dark:text-white border border-red-500/20 dark:border-white/15 backdrop-blur-md transition-colors"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
