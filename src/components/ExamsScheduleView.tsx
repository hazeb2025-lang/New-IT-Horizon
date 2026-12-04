import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Monitor,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Course,
  CourseCategory,
  ExamPeriod,
  ExamScheduleItem,
} from '../types/course';
import { ExamSlotModal } from './ExamSlotModal';
import { FAST_TRANSITION, SETTLE_EASE, TAB_SPRING } from '../utils/motionPresets';

interface ExamsScheduleViewProps {
  exams: ExamScheduleItem[];
  courses: Course[];
  canManageContent?: boolean;
  onAddExam: (item: Omit<ExamScheduleItem, 'id'>) => void;
  onUpdateExam: (id: string, item: Omit<ExamScheduleItem, 'id'>) => void;
  onDeleteExam: (id: string) => void;
  onUndoDeleteExam?: () => void;
  canUndoDelete?: boolean;
  lastDeletedTitle?: string;
  onResetExams: () => void;
  onOpenCourse?: (courseId: string) => void;
}

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function getDayNameFromDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return ARABIC_WEEKDAYS[dt.getDay()] || '';
}

function getRelativeDayLabel(dateStr: string): { text: string; isPast: boolean; isToday: boolean } {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return { text: '', isPast: false, isToday: false };
  }
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return { text: 'اليوم', isPast: false, isToday: true };
  if (diffDays === 1) return { text: 'غداً', isPast: false, isToday: false };
  if (diffDays === 2) return { text: 'بعد يومين', isPast: false, isToday: false };
  if (diffDays > 2 && diffDays <= 10) {
    return { text: `بعد ${diffDays} أيام`, isPast: false, isToday: false };
  }
  if (diffDays > 10) {
    return { text: `بعد ${diffDays} يوماً`, isPast: false, isToday: false };
  }
  if (diffDays === -1) return { text: 'أمس', isPast: true, isToday: false };
  return { text: 'منتهٍ', isPast: true, isToday: false };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const ExamsScheduleView: React.FC<ExamsScheduleViewProps> = ({
  exams,
  courses,
  canManageContent = false,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  onUndoDeleteExam,
  canUndoDelete = false,
  lastDeletedTitle,
  onResetExams,
  onOpenCourse,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | CourseCategory>('all');
  const [periodView, setPeriodView] = useState<'both' | ExamPeriod>('both');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const sorted = [...exams].sort((a, b) => a.examDate.localeCompare(b.examDate));
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    const anchor = sorted.find((e) => e.examDate >= todayStr) || sorted[0];
    if (anchor) {
      const [y, m] = anchor.examDate.split('-').map(Number);
      if (Number.isFinite(y) && Number.isFinite(m)) {
        return { year: y, month: m - 1 };
      }
    }
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamScheduleItem | null>(null);
  const [defaultPeriod, setDefaultPeriod] = useState<ExamPeriod>('monthly');
  const [confirmReset, setConfirmReset] = useState(false);

  const courseExists = useMemo(() => {
    const ids = new Set(courses.map((c) => c.id));
    return (id?: string) => Boolean(id && ids.has(id));
  }, [courses]);

  const sortByDateTime = (list: ExamScheduleItem[]) =>
    [...list].sort((a, b) => {
      const dateCmp = a.examDate.localeCompare(b.examDate);
      if (dateCmp !== 0) return dateCmp;
      return a.startTime.localeCompare(b.startTime);
    });

  const examsByDate = useMemo(() => {
    const map = new Map<string, ExamScheduleItem[]>();
    exams.forEach((ex) => {
      const list = map.get(ex.examDate) || [];
      list.push(ex);
      map.set(ex.examDate, list);
    });
    return map;
  }, [exams]);

  const monthlyExams = useMemo(
    () =>
      sortByDateTime(
        exams.filter(
          (e) =>
            e.period === 'monthly' &&
            (categoryFilter === 'all' || e.category === categoryFilter) &&
            (!selectedDate || e.examDate === selectedDate)
        )
      ),
    [exams, categoryFilter, selectedDate]
  );

  const finalExams = useMemo(
    () =>
      sortByDateTime(
        exams.filter(
          (e) =>
            e.period === 'final' &&
            (categoryFilter === 'all' || e.category === categoryFilter) &&
            (!selectedDate || e.examDate === selectedDate)
        )
      ),
    [exams, categoryFilter, selectedDate]
  );

  const summary = useMemo(() => {
    const allMonthly = exams.filter((e) => e.period === 'monthly');
    const allFinal = exams.filter((e) => e.period === 'final');
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    const nextUpcoming = sortByDateTime(exams.filter((e) => e.examDate >= todayStr))[0];

    return {
      monthlyTotal: allMonthly.length,
      monthlyTheory: allMonthly.filter((e) => e.category === 'theoretical').length,
      monthlyPractical: allMonthly.filter((e) => e.category === 'practical').length,
      finalTotal: allFinal.length,
      finalTheory: allFinal.filter((e) => e.category === 'theoretical').length,
      finalPractical: allFinal.filter((e) => e.category === 'practical').length,
      nextUpcoming,
      todayStr,
    };
  }, [exams]);

  // Calendar Grid Days
  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDay = new Date(year, month, 1).getDay(); // 0=Sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { day: number | null; dateStr?: string }[] = [];

    for (let i = 0; i < firstDay; i++) {
      cells.push({ day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateStr: `${year}-${pad2(month + 1)}-${pad2(d)}`,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null });
    }
    return cells;
  }, [calendarMonth]);

  const shiftMonth = (delta: number) => {
    setCalendarMonth((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const handleOpenAdd = (period: ExamPeriod) => {
    setEditingExam(null);
    setDefaultPeriod(period);
    setModalOpen(true);
  };

  const handleOpenEdit = (exam: ExamScheduleItem) => {
    setEditingExam(exam);
    setDefaultPeriod(exam.period);
    setModalOpen(true);
  };

  const handleSave = (payload: Omit<ExamScheduleItem, 'id'>, existingId?: string) => {
    if (existingId) {
      onUpdateExam(existingId, payload);
    } else {
      onAddExam(payload);
    }
  };

  const renderExamSection = (
    period: ExamPeriod,
    title: string,
    subtitle: string,
    items: ExamScheduleItem[]
  ) => {
    const theoryCount = items.filter((i) => i.category === 'theoretical').length;
    const practicalCount = items.filter((i) => i.category === 'practical').length;

    return (
      <motion.section
        key={period}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: SETTLE_EASE }}
        aria-label={title}
        className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
      >
        {/* Section Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {title}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                ({items.length} اختبار · {theoryCount} نظري · {practicalCount} عملي)
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>

          {canManageContent && (
            <button
              type="button"
              onClick={() => handleOpenAdd(period)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors whitespace-nowrap self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>
                {period === 'monthly' ? 'إضافة اختبار شهري' : 'إضافة اختبار نهائي'}
              </span>
            </button>
          )}
        </div>

        {/* Empty State */}
        {items.length === 0 ? (
          <div className="p-10 text-center space-y-2.5">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {selectedDate
                ? `لا توجد اختبارات مسجلة بتاريخ ${selectedDate} في هذا القسم.`
                : 'لا توجد اختبارات مسجلة في هذا الجدول وفق التصفية الحالية.'}
            </p>
            {selectedDate ? (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline"
              >
                عرض جميع تواريخ الاختبارات
              </button>
            ) : (
              canManageContent && (
                <button
                  type="button"
                  onClick={() => handleOpenAdd(period)}
                  className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline"
                >
                  + إضافة موعد اختبار جديد
                </button>
              )
            )}
          </div>
        ) : (
          <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <AnimatePresence initial={false}>
              {items.map((item) => {
                const isPractical = item.category === 'practical';
                const dayName = getDayNameFromDate(item.examDate);
                const rel = getRelativeDayLabel(item.examDate);
                const isLinked = courseExists(item.courseId);

                return (
                  <motion.article
                    key={item.id}
                    layout="position"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={FAST_TRANSITION}
                    whileHover={{ y: -1 }}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/55 dark:bg-slate-950/40 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3.5">
                      {/* Square Exam Date/Category Thumbnail (Matching Reference Screen 5 Cards) */}
                      <div
                        className={`w-14 h-14 rounded-xl shrink-0 flex flex-col items-center justify-center border ${
                          period === 'final'
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
                            : 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-900/60 text-sky-800 dark:text-sky-300'
                        }`}
                      >
                        <span className="font-mono text-sm font-bold leading-none tabular-nums">
                          {item.examDate.slice(8, 10)}
                        </span>
                        <span className="text-[10px] font-semibold mt-1">
                          {ARABIC_MONTHS[Number(item.examDate.slice(5, 7)) - 1] || ''}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                              {item.courseCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isPractical
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-sky-700 dark:text-sky-300'
                              }`}
                            >
                              {isPractical ? (
                                <Monitor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{isPractical ? 'عملي' : 'نظري'}</span>
                            </span>
                          </div>

                          {rel.text && (
                            <span
                              className={`text-xs font-semibold tabular-nums ${
                                rel.isToday
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : rel.isPast
                                    ? 'text-slate-400 dark:text-slate-500'
                                    : 'text-sky-700 dark:text-sky-300'
                              }`}
                            >
                              {rel.text}
                            </span>
                          )}
                        </div>

                        {isLinked && onOpenCourse && item.courseId ? (
                          <button
                            type="button"
                            onClick={() => onOpenCourse(item.courseId!)}
                            className="block w-full text-right text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
                          >
                            {item.courseTitle}
                          </button>
                        ) : (
                          <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                            {item.courseTitle}
                          </h4>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                          <span className="font-mono tabular-nums">
                            {dayName} {item.examDate}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            <span dir="ltr">
                              {item.startTime} – {item.endTime}
                            </span>
                          </span>
                          {item.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                              <span>{item.location}</span>
                            </span>
                          )}
                        </div>

                        {item.seatOrGroup && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {item.seatOrGroup}
                          </p>
                        )}
                      </div>
                    </div>

                    {canManageContent && (
                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExam(item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>حذف</span>
                        </button>
                      </div>
                    )}
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </motion.section>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Calendar + Filters Grid (Matching Reference Screen 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Interactive Monthly Calendar Card */}
        <section
          aria-label="التقويم الأكاديمي للاختبارات"
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs flex flex-col"
        >
          <div className="bg-madrasati-header text-white px-4 py-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="الشهر السابق"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="text-center">
              <span className="text-sm font-bold">
                {ARABIC_MONTHS[calendarMonth.month]}{' '}
                <span className="font-mono tabular-nums">{calendarMonth.year}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="الشهر التالي"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-100 dark:border-slate-800">
              {['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.dateStr) {
                  return <span key={`empty-${idx}`} className="h-9" />;
                }
                const dayExams = examsByDate.get(cell.dateStr) || [];
                const hasExam = dayExams.length > 0;
                const isSelected = selectedDate === cell.dateStr;
                const isToday = summary.todayStr === cell.dateStr;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() =>
                      setSelectedDate((prev) =>
                        prev === cell.dateStr ? null : cell.dateStr!
                      )
                    }
                    title={
                      hasExam
                        ? `${dayExams.length} اختبار في ${cell.dateStr}`
                        : cell.dateStr
                    }
                    className={`relative h-9 rounded-xl font-mono text-xs font-semibold tabular-nums flex flex-col items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-sky-600 text-white shadow-xs'
                        : isToday
                          ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                          : hasExam
                            ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 ring-1 ring-sky-200 dark:ring-sky-800 hover:bg-sky-100'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {hasExam && !isSelected && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-sky-600 dark:bg-sky-400 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedDate && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  التاريخ المحدد: {selectedDate}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  className="font-semibold text-sky-700 dark:text-sky-300 hover:underline"
                >
                  عرض الكل
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Exams Summary & Filters Panel */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <CalendarClock
                className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                التقويم وجداول الاختبارات
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  الاختبارات الشهرية
                </span>
                <strong className="font-mono text-lg font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                  {summary.monthlyTotal}
                </strong>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1.5">
                  ({summary.monthlyTheory} نظري · {summary.monthlyPractical} عملي)
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  الاختبارات النهائية
                </span>
                <strong className="font-mono text-lg font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                  {summary.finalTotal}
                </strong>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1.5">
                  ({summary.finalTheory} نظري · {summary.finalPractical} عملي)
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  أقرب اختبار قادم
                </span>
                {summary.nextUpcoming ? (
                  <>
                    <strong className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 block truncate">
                      {summary.nextUpcoming.courseCode}
                    </strong>
                    <span className="font-mono text-[11px] text-sky-700 dark:text-sky-300 tabular-nums">
                      {summary.nextUpcoming.examDate}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-slate-400">لا توجد مواعيد قادمة</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                {(
                  [
                    { id: 'both', label: 'الجدولان معاً' },
                    { id: 'monthly', label: 'الشهرية' },
                    { id: 'final', label: 'النهائية' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPeriodView(opt.id)}
                    className={`relative px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      periodView === opt.id
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {periodView === opt.id && (
                      <motion.span
                        layoutId="exam-period-pill"
                        transition={TAB_SPRING}
                        className="absolute inset-0 bg-white dark:bg-slate-900 rounded-lg shadow-xs"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'theoretical', label: 'نظري' },
                    { id: 'practical', label: 'عملي' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategoryFilter(opt.id)}
                    className={`relative px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      categoryFilter === opt.id
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {categoryFilter === opt.id && (
                      <motion.span
                        layoutId="exam-category-pill"
                        transition={TAB_SPRING}
                        className="absolute inset-0 bg-white dark:bg-slate-900 rounded-lg shadow-xs"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {canManageContent && (
              confirmReset ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetExams();
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors whitespace-nowrap"
                  >
                    تأكيد الاستعادة
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap"
                  >
                    إلغاء
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>استعادة الافتراضي</span>
                </button>
              )
            )}
          </div>
        </section>
      </div>

      {/* Undo delete banner */}
      <AnimatePresence>
        {canManageContent && canUndoDelete && onUndoDeleteExam && (
          <motion.div
            key="exams-undo-banner"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={FAST_TRANSITION}
            role="status"
            aria-live="polite"
            className="px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 text-xs"
          >
            <span className="text-slate-700 dark:text-slate-300">
              تم حذف اختبار <strong>{lastDeletedTitle}</strong> من الجدول.
            </span>
            <button
              type="button"
              onClick={onUndoDeleteExam}
              className="px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors whitespace-nowrap"
            >
              تراجع عن الحذف
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Exam Sections */}
      <AnimatePresence initial={false}>
        {(periodView === 'both' || periodView === 'monthly') &&
          renderExamSection(
            'monthly',
            'جدول الاختبارات الشهرية (العملية والنظرية)',
            'مواعيد الاختبارات الشهرية والنصفية والتقييمات العملية الدورية.',
            monthlyExams
          )}

        {(periodView === 'both' || periodView === 'final') &&
          renderExamSection(
            'final',
            'جدول الاختبارات النهائية (العملية والنظرية)',
            'مواعيد الاختبارات النهائية للمقررات العملية والمقررات النظرية.',
            finalExams
          )}
      </AnimatePresence>

      {canManageContent && (
        <ExamSlotModal
          isOpen={modalOpen}
          courses={courses}
          existingExams={exams}
          editingExam={editingExam}
          defaultPeriod={defaultPeriod}
          onClose={() => {
            setModalOpen(false);
            setEditingExam(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
};
