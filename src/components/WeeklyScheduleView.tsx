import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Clock,
  LayoutGrid,
  List,
  MapPin,
  Monitor,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Course, WeekDay, WeeklyScheduleItem } from '../types/course';
import { WEEK_DAYS } from '../data/initialSchedule';
import { ScheduleSlotModal } from './ScheduleSlotModal';
import { FAST_TRANSITION, SETTLE_EASE, TAB_SPRING } from '../utils/motionPresets';

interface WeeklyScheduleViewProps {
  schedule: WeeklyScheduleItem[];
  courses: Course[];
  canManageContent?: boolean;
  onAddSlot: (item: Omit<WeeklyScheduleItem, 'id'>) => void;
  onUpdateSlot: (id: string, item: Omit<WeeklyScheduleItem, 'id'>) => void;
  onDeleteSlot: (id: string) => void;
  onUndoDeleteSlot?: () => void;
  canUndoDelete?: boolean;
  lastDeletedTitle?: string;
  onResetSchedule: () => void;
  onOpenCourse?: (courseId: string) => void;
}

function durationHours(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if (![sh, sm, eh, em].every(Number.isFinite)) return 0;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? diff / 60 : 0;
}

function getDefaultSelectedDay(): WeekDay {
  const jsDay = new Date().getDay(); // 0=Sun..6=Sat
  const map: Record<number, WeekDay> = {
    0: 'sunday',
    1: 'monday',
    2: 'tuesday',
    3: 'wednesday',
    4: 'thursday',
    5: 'sunday',
    6: 'saturday',
  };
  return map[jsDay] || 'sunday';
}

export const WeeklyScheduleView: React.FC<WeeklyScheduleViewProps> = ({
  schedule,
  courses,
  canManageContent = false,
  onAddSlot,
  onUpdateSlot,
  onDeleteSlot,
  onUndoDeleteSlot,
  canUndoDelete = false,
  lastDeletedTitle,
  onResetSchedule,
  onOpenCourse,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WeeklyScheduleItem | null>(null);
  const [defaultDay, setDefaultDay] = useState<WeekDay>('sunday');
  const [selectedDay, setSelectedDay] = useState<WeekDay>(getDefaultSelectedDay);
  const [viewMode, setViewMode] = useState<'daily' | 'grid'>('daily');
  const [showSaturday, setShowSaturday] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const hasSaturdayItems = useMemo(
    () => schedule.some((item) => item.day === 'saturday'),
    [schedule]
  );
  const saturdayVisible = showSaturday || hasSaturdayItems;

  const visibleDays = useMemo(
    () =>
      saturdayVisible
        ? WEEK_DAYS
        : WEEK_DAYS.filter((d) => d.key !== 'saturday'),
    [saturdayVisible]
  );

  const activeDay = useMemo<WeekDay>(() => {
    if (visibleDays.some((d) => d.key === selectedDay)) return selectedDay;
    return visibleDays[0]?.key || 'sunday';
  }, [visibleDays, selectedDay]);

  const scheduleByDay = useMemo(() => {
    const grouped: Record<WeekDay, WeeklyScheduleItem[]> = {
      sunday: [],
      monday: [],
      tuesday: [],
      wednesday: [],
      thursday: [],
      saturday: [],
    };
    schedule.forEach((item) => {
      if (grouped[item.day]) {
        grouped[item.day].push(item);
      }
    });
    (Object.keys(grouped) as WeekDay[]).forEach((dayKey) => {
      grouped[dayKey].sort((a, b) => a.startTime.localeCompare(b.startTime));
    });
    return grouped;
  }, [schedule]);

  const weeklyStats = useMemo(() => {
    const totalSessions = schedule.length;
    const totalHours = schedule.reduce(
      (sum, item) => sum + durationHours(item.startTime, item.endTime),
      0
    );
    const theoreticalSessions = schedule.filter(
      (item) => item.category === 'theoretical'
    ).length;
    const practicalSessions = schedule.filter(
      (item) => item.category === 'practical'
    ).length;
    const formattedHours = Number.isInteger(totalHours)
      ? String(totalHours)
      : totalHours.toFixed(1);
    return {
      totalSessions,
      formattedHours,
      theoreticalSessions,
      practicalSessions,
    };
  }, [schedule]);

  const courseExists = useMemo(() => {
    const set = new Set(courses.map((c) => c.id));
    return (id?: string) => Boolean(id && set.has(id));
  }, [courses]);

  const handleOpenAdd = (day: WeekDay = activeDay) => {
    setEditingItem(null);
    setDefaultDay(day);
    setModalOpen(true);
  };

  const handleOpenEdit = (item: WeeklyScheduleItem) => {
    setEditingItem(item);
    setDefaultDay(item.day);
    setModalOpen(true);
  };

  const handleSaveSlot = (
    payload: Omit<WeeklyScheduleItem, 'id'>,
    existingId?: string
  ) => {
    if (existingId) {
      onUpdateSlot(existingId, payload);
    } else {
      onAddSlot(payload);
    }
  };

  const selectedDayInfo = visibleDays.find((d) => d.key === activeDay) || visibleDays[0];
  const selectedDayItems = scheduleByDay[activeDay] || [];

  return (
    <section className="space-y-5" aria-label="الجدول الدراسي الأسبوعي">
      {/* Header & Controls Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarDays
              className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              جدولي الأسبوعي
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              إجمالي الحصص:{' '}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {weeklyStats.totalSessions}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              الساعات الأسبوعية:{' '}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {weeklyStats.formattedHours} س
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-sky-700 dark:text-sky-300 font-medium">
              {weeklyStats.theoreticalSessions} نظري
            </span>
            <span aria-hidden="true">/</span>
            <span className="tabular-nums text-amber-700 dark:text-amber-300 font-medium">
              {weeklyStats.practicalSessions} عملي
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switcher: Madrasati Daily Timeline vs Full Week Grid */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'daily'
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {viewMode === 'daily' && (
                <motion.span
                  layoutId="schedule-view-mode"
                  transition={TAB_SPRING}
                  className="absolute inset-0 bg-white dark:bg-slate-900 rounded-lg shadow-xs"
                  aria-hidden="true"
                />
              )}
              <List className="w-3.5 h-3.5 relative z-10" aria-hidden="true" />
              <span className="relative z-10">عرض اليوم</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {viewMode === 'grid' && (
                <motion.span
                  layoutId="schedule-view-mode"
                  transition={TAB_SPRING}
                  className="absolute inset-0 bg-white dark:bg-slate-900 rounded-lg shadow-xs"
                  aria-hidden="true"
                />
              )}
              <LayoutGrid className="w-3.5 h-3.5 relative z-10" aria-hidden="true" />
              <span className="relative z-10">الأسبوع كاملاً</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSaturday((v) => !v)}
            aria-pressed={saturdayVisible}
            disabled={hasSaturdayItems}
            title={
              hasSaturdayItems
                ? 'يوم السبت ظاهر تلقائياً لوجود حصص مجدولة فيه'
                : 'إظهار أو إخفاء يوم السبت'
            }
            className={`px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap disabled:opacity-60 ${
              saturdayVisible
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {saturdayVisible ? 'السبت: ظاهر' : 'إظهار السبت'}
          </button>

          {canManageContent && (
            <>
              {confirmReset ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetSchedule();
                    }}
                    className="px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors whitespace-nowrap"
                  >
                    تأكيد الاستعادة
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap"
                  >
                    إلغاء
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>استعادة الافتراضي</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleOpenAdd(activeDay)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>إضافة مادة للجدول</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline Undo Banner */}
      <AnimatePresence>
        {canManageContent && canUndoDelete && onUndoDeleteSlot && (
          <motion.div
            key="schedule-undo-banner"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={FAST_TRANSITION}
            role="status"
            aria-live="polite"
            className="px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 text-xs"
          >
            <span className="text-slate-700 dark:text-slate-300">
              تم حذف حصة <strong>{lastDeletedTitle}</strong> من جدول الأسبوع.
            </span>
            <button
              type="button"
              onClick={onUndoDeleteSlot}
              className="px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors whitespace-nowrap"
            >
              تراجع عن الحذف
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {viewMode === 'daily' ? (
        <div className="space-y-5">
          {/* Signature Madrasati Weekday Strip with Circular Emerald-Teal Active State */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xs">
            <div
              role="tablist"
              aria-label="أيام الأسبوع الدراسي"
              className="grid grid-cols-5 sm:flex sm:items-center sm:justify-around gap-2"
            >
              {visibleDays.map((dayInfo) => {
                const count = scheduleByDay[dayInfo.key].length;
                const isSelected = activeDay === dayInfo.key;
                return (
                  <button
                    key={dayInfo.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedDay(dayInfo.key)}
                    className="flex flex-col items-center gap-1.5 py-1.5 px-2 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                  >
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        isSelected
                          ? 'text-sky-700 dark:text-sky-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {dayInfo.label}
                    </span>
                    <span
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-mono text-sm font-bold tabular-nums transition-all ${
                        isSelected
                          ? 'bg-sky-600 text-white shadow-sm scale-105'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Timeline Cards (Matching Reference Screen 4) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                حصص يوم {selectedDayInfo?.label}
                <span className="mr-2 font-mono text-xs font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                  ({selectedDayItems.length})
                </span>
              </h3>
              {canManageContent && (
                <button
                  type="button"
                  onClick={() => handleOpenAdd(activeDay)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 dark:text-sky-300 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>إضافة حصة ليوم {selectedDayInfo?.label}</span>
                </button>
              )}
            </div>

            {selectedDayItems.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2.5 shadow-xs">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  لا توجد حصص مجدولة ليوم {selectedDayInfo?.label}.
                </p>
                {canManageContent && (
                  <button
                    type="button"
                    onClick={() => handleOpenAdd(activeDay)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إضافة مادة لهذا اليوم</span>
                  </button>
                )}
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeDay}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={FAST_TRANSITION}
                  className="space-y-3"
                >
                  {selectedDayItems.map((item) => {
                    const isPractical = item.category === 'practical';
                    const isLinked = courseExists(item.courseId);

                    return (
                      <motion.article
                        key={item.id}
                        layout="position"
                        whileHover={{ y: -1 }}
                        className="flex items-stretch gap-3 sm:gap-4"
                      >
                        {/* Side Time Column (Matching Screen 4) */}
                        <div className="w-20 sm:w-24 shrink-0 flex flex-col justify-center items-center text-center bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-2 py-3 shadow-xs">
                          <span dir="ltr" className="font-mono text-xs sm:text-sm font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                            {item.startTime}
                          </span>
                          <span className="text-[10px] text-slate-400 my-0.5">—</span>
                          <span dir="ltr" className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.endTime}
                          </span>
                        </div>

                        {/* Main Crisp White Slot Card */}
                        <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div
                              className={`w-12 h-12 rounded-xl shrink-0 flex items-center justify-center border ${
                                isPractical
                                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-300'
                                  : 'bg-sky-50 dark:bg-sky-950/50 border-sky-200/80 dark:border-sky-900/60 text-sky-700 dark:text-sky-300'
                              }`}
                            >
                              {isPractical ? (
                                <Monitor className="w-5 h-5" aria-hidden="true" />
                              ) : (
                                <BookOpen className="w-5 h-5" aria-hidden="true" />
                              )}
                            </div>

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                                  {item.courseCode}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-semibold ${
                                    isPractical
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : 'text-sky-700 dark:text-sky-300'
                                  }`}
                                >
                                  {isPractical ? 'تطبيق عملي' : 'محاضرة نظرية'}
                                </span>
                              </div>

                              {isLinked && onOpenCourse && item.courseId ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenCourse(item.courseId!)}
                                  className="block text-right text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 hover:text-sky-700 dark:hover:text-sky-300 leading-snug transition-colors"
                                >
                                  {item.courseTitle}
                                </button>
                              ) : (
                                <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                                  {item.courseTitle}
                                </h4>
                              )}

                              {(item.location || item.instructorOrNote) && (
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                  {item.location && (
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                                      <span>{item.location}</span>
                                    </span>
                                  )}
                                  {item.instructorOrNote && (
                                    <span>{item.instructorOrNote}</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                            {isLinked && onOpenCourse && item.courseId && (
                              <button
                                type="button"
                                onClick={() => onOpenCourse(item.courseId!)}
                                className="px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 rounded-lg transition-colors whitespace-nowrap"
                              >
                                تفاصيل المادة
                              </button>
                            )}

                            {canManageContent && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(item)}
                                  aria-label={`تعديل حصة ${item.courseTitle}`}
                                  className="p-2 rounded-lg text-slate-500 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors"
                                >
                                  <Pencil className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteSlot(item.id)}
                                  aria-label={`حذف حصة ${item.courseTitle} من الجدول`}
                                  className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </div>
      ) : (
        /* Full Week Grid Mode */
        <div
          className={`grid grid-cols-1 md:grid-cols-2 gap-4 items-start ${
            saturdayVisible ? 'xl:grid-cols-6 lg:grid-cols-3' : 'lg:grid-cols-5'
          }`}
        >
          {visibleDays.map((dayInfo, dayIdx) => {
            const items = scheduleByDay[dayInfo.key];
            return (
              <motion.div
                key={dayInfo.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: dayIdx * 0.035, ease: SETTLE_EASE }}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-xs"
              >
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-sky-50/60 dark:bg-slate-800/40 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {dayInfo.label}
                    </h3>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      ({items.length})
                    </span>
                  </div>

                  {canManageContent && (
                    <button
                      type="button"
                      onClick={() => handleOpenAdd(dayInfo.key)}
                      title={`إضافة حصة ليوم ${dayInfo.label}`}
                      aria-label={`إضافة حصة ليوم ${dayInfo.label}`}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-100/70 dark:hover:bg-sky-950/50 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>إضافة</span>
                    </button>
                  )}
                </div>

                <div className="p-3 space-y-2.5 flex-1">
                  {items.length === 0 ? (
                    <div className="py-8 px-3 text-center space-y-2">
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        لا توجد حصص مجدولة
                      </p>
                      {canManageContent && (
                        <button
                          type="button"
                          onClick={() => handleOpenAdd(dayInfo.key)}
                          className="text-xs font-medium text-sky-700 dark:text-sky-300 hover:underline"
                        >
                          + إضافة مادة لهذا اليوم
                        </button>
                      )}
                    </div>
                  ) : (
                    <AnimatePresence initial={false}>
                      {items.map((item) => {
                        const isPractical = item.category === 'practical';
                        const isLinked = courseExists(item.courseId);
                        return (
                          <motion.article
                            key={item.id}
                            layout="position"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={FAST_TRANSITION}
                            whileHover={{ y: -2 }}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                                {item.courseCode}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 font-medium ${
                                  isPractical
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-sky-700 dark:text-sky-300'
                                }`}
                              >
                                {isPractical ? (
                                  <Monitor className="w-3 h-3 shrink-0" aria-hidden="true" />
                                ) : (
                                  <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                                )}
                                <span>{isPractical ? 'عملي' : 'نظري'}</span>
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                              <span dir="ltr">
                                {item.startTime} – {item.endTime}
                              </span>
                            </div>

                            {isLinked && onOpenCourse && item.courseId ? (
                              <button
                                type="button"
                                onClick={() => onOpenCourse(item.courseId!)}
                                className="block w-full text-right text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-sky-700 dark:hover:text-sky-300 leading-snug transition-colors"
                              >
                                {item.courseTitle}
                              </button>
                            ) : (
                              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                                {item.courseTitle}
                              </h4>
                            )}

                            {(item.location || item.instructorOrNote) && (
                              <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                                {item.location && (
                                  <div className="flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{item.location}</span>
                                  </div>
                                )}
                                {item.instructorOrNote && (
                                  <p className="text-slate-500 dark:text-slate-400 truncate">
                                    {item.instructorOrNote}
                                  </p>
                                )}
                              </div>
                            )}

                            {canManageContent && (
                              <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(item)}
                                  aria-label={`تعديل حصة ${item.courseTitle}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <Pencil className="w-3 h-3" aria-hidden="true" />
                                  <span>تعديل</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteSlot(item.id)}
                                  aria-label={`حذف حصة ${item.courseTitle} من الجدول`}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                                  <span>حذف</span>
                                </button>
                              </div>
                            )}
                          </motion.article>
                        );
                      })}
                    </AnimatePresence>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal (Supervisor only) */}
      {canManageContent && (
        <ScheduleSlotModal
          isOpen={modalOpen}
          courses={courses}
          existingItems={schedule}
          editingItem={editingItem}
          defaultDay={defaultDay}
          onClose={() => {
            setModalOpen(false);
            setEditingItem(null);
          }}
          onSave={handleSaveSlot}
        />
      )}
    </section>
  );
};
