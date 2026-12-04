import React, { useMemo, useState } from 'react';
import { BookOpen, CalendarRange, GraduationCap, Monitor } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AcademicYear, Course } from '../types/course';
import { SemesterChartDatum, SemesterProgressChart } from './SemesterProgressChart';
import { FAST_TRANSITION, SETTLE_EASE, TAB_SPRING } from '../utils/motionPresets';

interface ProgressAnalyticsViewProps {
  courses: Course[];
  onSelectYearTab: (year: AcademicYear, semester?: 1 | 2) => void;
}

const YEAR_NAMES: Record<AcademicYear, string> = {
  1: 'السنة الأولى — التأسيس البرمجي والمنطق',
  2: 'السنة الثانية — البيانات والخوارزميات والويب',
  3: 'السنة الثالثة — هندسة البرمجيات والشبكات والأمن',
  4: 'السنة الرابعة — السحابة والذكاء الاصطناعي ومشروع التخرج',
};

const YEAR_SHORT: Record<AcademicYear, string> = {
  1: 'السنة الأولى',
  2: 'السنة الثانية',
  3: 'السنة الثالثة',
  4: 'السنة الرابعة',
};

export const ProgressAnalyticsView: React.FC<ProgressAnalyticsViewProps> = ({
  courses,
  onSelectYearTab,
}) => {
  const [breakdownMode, setBreakdownMode] = useState<'semesters' | 'years'>('semesters');

  const theoryCourses = courses.filter((c) => c.category === 'theoretical');
  const labCourses = courses.filter((c) => c.category === 'practical');

  const calcStats = (list: Course[]) => {
    const totalCredits = list.reduce((acc, c) => acc + c.credits, 0);
    const completedCredits = list
      .filter((c) => c.status === 'completed')
      .reduce((acc, c) => acc + c.credits, 0);
    const completedCount = list.filter((c) => c.status === 'completed').length;
    const inProgressCount = list.filter((c) => c.status === 'in_progress').length;
    const pendingCount = list.filter((c) => c.status === 'pending').length;

    const creditCompletionPct =
      totalCredits > 0 ? Math.round((completedCredits / totalCredits) * 100) : 0;

    // Weighted progress across all courses (reflects partial progress on in_progress courses)
    const weightedProgressSum = list.reduce(
      (acc, c) => acc + (c.progress / 100) * c.credits,
      0
    );
    const weightedProgressPct =
      totalCredits > 0 ? Math.round((weightedProgressSum / totalCredits) * 100) : 0;

    // GPA calculation for graded courses
    const gradedCourses = list.filter(
      (c) => typeof c.gradePoints === 'number' && !Number.isNaN(c.gradePoints)
    );
    const gradedCredits = gradedCourses.reduce((acc, c) => acc + c.credits, 0);
    const qualityPoints = gradedCourses.reduce(
      (acc, c) => acc + (c.gradePoints || 0) * c.credits,
      0
    );
    const gpa = gradedCredits > 0 ? qualityPoints / gradedCredits : null;

    return {
      totalCount: list.length,
      totalCredits,
      completedCredits,
      completedCount,
      inProgressCount,
      pendingCount,
      creditCompletionPct,
      weightedProgressPct,
      gradedCredits,
      qualityPoints,
      gpa,
    };
  };

  const overallStats = useMemo(() => calcStats(courses), [courses]);
  const theoryStats = useMemo(() => calcStats(theoryCourses), [theoryCourses]);
  const labStats = useMemo(() => calcStats(labCourses), [labCourses]);

  const semesterTerms = useMemo(() => {
    const terms: {
      key: string;
      year: AcademicYear;
      semester: 1 | 2;
      termNumber: number;
      items: Course[];
      stats: ReturnType<typeof calcStats>;
      theoryCount: number;
      labCount: number;
      gpaSharePct: number;
    }[] = [];

    ([1, 2, 3, 4] as AcademicYear[]).forEach((year) => {
      ([1, 2] as const).forEach((semester) => {
        const items = courses.filter((c) => c.year === year && c.semester === semester);
        if (items.length > 0) {
          const stats = calcStats(items);
          const gpaSharePct =
            overallStats.qualityPoints > 0 && stats.qualityPoints > 0
              ? Math.round((stats.qualityPoints / overallStats.qualityPoints) * 100)
              : 0;
          terms.push({
            key: `${year}-${semester}`,
            year,
            semester,
            termNumber: (year - 1) * 2 + semester,
            items,
            stats,
            theoryCount: items.filter((c) => c.category === 'theoretical').length,
            labCount: items.filter((c) => c.category === 'practical').length,
            gpaSharePct,
          });
        }
      });
    });

    return terms;
  }, [courses, overallStats.qualityPoints]);

  const chartData: SemesterChartDatum[] = useMemo(() => {
    let runningCompletedCredits = 0;
    const totalDegreeCredits = overallStats.totalCredits;

    return semesterTerms.map((term) => {
      runningCompletedCredits += term.stats.completedCredits;
      const cumulativeCompletionPct =
        totalDegreeCredits > 0
          ? Math.round((runningCompletedCredits / totalDegreeCredits) * 100)
          : 0;

      return {
        key: term.key,
        termNumber: term.termNumber,
        label: `الفصل ${term.termNumber}`,
        year: term.year,
        semester: term.semester,
        creditCompletionPct: term.stats.creditCompletionPct,
        weightedProgressPct: term.stats.weightedProgressPct,
        cumulativeCompletionPct,
        completedCredits: term.stats.completedCredits,
        totalCredits: term.stats.totalCredits,
        gpa: term.stats.gpa,
      };
    });
  }, [semesterTerms, overallStats.totalCredits]);

  return (
    <div className="space-y-6">
      {/* Cumulative Academic Standing Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: SETTLE_EASE }}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                المعدل التراكمي التقديري (GPA)
              </span>
              <div className="flex items-baseline gap-2">
                <strong className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {overallStats.gpa !== null ? overallStats.gpa.toFixed(2) : '—'}
                </strong>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  / 4.00
                </span>
              </div>
            </div>
          </div>

          <div className="border-t md:border-t-0 md:border-r border-slate-100 dark:border-slate-800 pt-4 md:pt-0 md:pr-5">
            <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">
              نقاط الجودة والساعات المرصودة
            </span>
            <div className="flex items-baseline gap-3">
              <strong className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {overallStats.qualityPoints.toFixed(1)} نقطة
              </strong>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                من {overallStats.gradedCredits} ساعة مرصودة
              </span>
            </div>
          </div>

          <div className="border-t md:border-t-0 md:border-r border-slate-100 dark:border-slate-800 pt-4 md:pt-0 md:pr-5">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-500 dark:text-slate-400">
                معدل إتمام الساعات الكلي
              </span>
              <span className="font-mono font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
                {overallStats.completedCredits} / {overallStats.totalCredits} ساعة (
                {overallStats.creditCompletionPct}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-600 dark:bg-sky-500 rounded-full transition-all duration-200"
                style={{ width: `${overallStats.creditCompletionPct}%` }}
              />
            </div>
          </div>
        </div>
      </motion.div>

      {/* D3 Line Chart: Progress Across Semesters */}
      <SemesterProgressChart
        data={chartData}
        onSelectTerm={(year, semester) => onSelectYearTab(year, semester)}
      />

      {/* Theory vs Practical Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.05, ease: SETTLE_EASE }}
          whileHover={{ y: -2 }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 flex items-center justify-center">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  المسار النظري
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  الأسس العلمية والخوارزميات وهندسة النظم
                </p>
              </div>
            </div>
            <span className="font-mono text-xl font-bold text-sky-700 dark:text-sky-400 tabular-nums">
              {theoryStats.creditCompletionPct}%
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
            <div
              className="h-full bg-sky-600 dark:bg-sky-500 rounded-full transition-all duration-200"
              style={{ width: `${theoryStats.creditCompletionPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">الساعات المنجزة</span>
              <strong className="font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                {theoryStats.completedCredits} / {theoryStats.totalCredits}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">مكتملة</span>
              <strong className="font-mono text-sm text-emerald-700 dark:text-emerald-400 tabular-nums">
                {theoryStats.completedCount} مواد
              </strong>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">قيد الدراسة</span>
              <strong className="font-mono text-sm text-sky-700 dark:text-sky-400 tabular-nums">
                {theoryStats.inProgressCount} مواد
              </strong>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.09, ease: SETTLE_EASE }}
          whileHover={{ y: -2 }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                <Monitor className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  المسار العملي والمقررات التطبيقية
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  التطبيقات البرمجية ومقررات الشبكات والسحابة العملية
                </p>
              </div>
            </div>
            <span className="font-mono text-xl font-bold text-teal-700 dark:text-teal-300 tabular-nums">
              {labStats.creditCompletionPct}%
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
            <div
              className="h-full bg-teal-600 dark:bg-teal-400 rounded-full transition-all duration-200"
              style={{ width: `${labStats.creditCompletionPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">الساعات المنجزة</span>
              <strong className="font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                {labStats.completedCredits} / {labStats.totalCredits}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">مكتملة</span>
              <strong className="font-mono text-sm text-emerald-700 dark:text-emerald-400 tabular-nums">
                {labStats.completedCount} عملي
              </strong>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">قيد الدراسة</span>
              <strong className="font-mono text-sm text-sky-700 dark:text-sky-400 tabular-nums">
                {labStats.inProgressCount} عملي
              </strong>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Semester-Based & Year-Based Breakdown Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarRange className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {breakdownMode === 'semesters'
                  ? 'التقدم الأكاديمي والمعدل الفصلي حسب الفصول الدراسية'
                  : 'ملخص الإنجاز حسب السنوات الدراسية'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {breakdownMode === 'semesters'
                  ? 'يعرض نسبة إتمام الساعات المعتمدة، التقدم الفعلي، ومساهمة كل فصل في المعدل التراكمي.'
                  : 'نظرة شاملة على تقدم كل سنة دراسية وتوزيع المواد النظرية والعملية.'}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="تبديل عرض التحليلات"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setBreakdownMode('semesters')}
              className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                breakdownMode === 'semesters'
                  ? 'text-sky-700 dark:text-sky-400'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {breakdownMode === 'semesters' && (
                <motion.span
                  layoutId="analytics-breakdown-pill"
                  transition={TAB_SPRING}
                  className="absolute inset-0 bg-white dark:bg-slate-900 rounded-md shadow-xs"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">
                الفصول الدراسية ({semesterTerms.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setBreakdownMode('years')}
              className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                breakdownMode === 'years'
                  ? 'text-sky-700 dark:text-sky-400'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {breakdownMode === 'years' && (
                <motion.span
                  layoutId="analytics-breakdown-pill"
                  transition={TAB_SPRING}
                  className="absolute inset-0 bg-white dark:bg-slate-900 rounded-md shadow-xs"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">السنوات الدراسية (4)</span>
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {breakdownMode === 'semesters' ? (
            <motion.div
              key="breakdown-semesters"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={FAST_TRANSITION}
              className="divide-y divide-slate-200 dark:divide-slate-800"
            >
            {semesterTerms.map((term) => (
              <div
                key={term.key}
                className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                {/* Term Info */}
                <div className="space-y-1 min-w-[230px]">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    الفصل {term.termNumber} — {YEAR_SHORT[term.year]} (الفصل{' '}
                    {term.semester === 1 ? 'الأول' : 'الثاني'})
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{term.theoryCount} نظري</span>
                    <span aria-hidden="true">·</span>
                    <span>{term.labCount} عملي</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {term.stats.completedCount}/{term.stats.totalCount} مواد مكتملة
                    </span>
                  </div>
                </div>

                {/* Term Metrics: Credit Completion + Active Progress + GPA Contribution */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1 max-w-2xl">
                  {/* Credit Completion Rate */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 dark:text-slate-400">إتمام الساعات</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {term.stats.completedCredits}/{term.stats.totalCredits} س ({term.stats.creditCompletionPct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-200"
                        style={{ width: `${term.stats.creditCompletionPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Weighted Progress (including in-progress courses) */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 dark:text-slate-400">التقدم الفعلي</span>
                      <span className="font-mono font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
                        {term.stats.weightedProgressPct}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-600 dark:bg-sky-500 rounded-full transition-all duration-200"
                        style={{ width: `${term.stats.weightedProgressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Term GPA & Contribution */}
                  <div className="flex flex-col justify-center">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      المعدل الفصلي والمساهمة
                    </span>
                    {term.stats.gpa !== null ? (
                      <div className="flex flex-wrap items-baseline gap-2 text-xs mt-0.5">
                        <strong className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {term.stats.gpa.toFixed(2)}
                        </strong>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {term.stats.qualityPoints.toFixed(1)} نقطة ({term.gpaSharePct}%)
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                        لم تُرصد درجات بعد
                      </span>
                    )}
                  </div>
                </div>

                {/* Action */}
                <button
                  type="button"
                  onClick={() => onSelectYearTab(term.year, term.semester)}
                  className="px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap self-start lg:self-center"
                >
                  عرض مواد الفصل
                </button>
              </div>
            ))}
            </motion.div>
          ) : (
            <motion.div
              key="breakdown-years"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={FAST_TRANSITION}
              className="divide-y divide-slate-200 dark:divide-slate-800"
            >
            {([1, 2, 3, 4] as AcademicYear[]).map((year) => {
              const yearCourses = courses.filter((c) => c.year === year);
              const yStats = calcStats(yearCourses);
              const yTheory = yearCourses.filter((c) => c.category === 'theoretical').length;
              const yLabs = yearCourses.filter((c) => c.category === 'practical').length;

              return (
                <div
                  key={year}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {YEAR_NAMES[year]}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{yTheory} مواد نظرية</span>
                      <span aria-hidden="true">·</span>
                      <span>{yLabs} مواد عملية</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {yStats.completedCredits} / {yStats.totalCredits} ساعة معتمدة
                      </span>
                      {yStats.gpa !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                            المعدل: {yStats.gpa.toFixed(2)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-36">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-500 dark:text-slate-400">الإنجاز</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {yStats.creditCompletionPct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full"
                          style={{ width: `${yStats.creditCompletionPct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectYearTab(year)}
                      className="px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap"
                    >
                      عرض المواد
                    </button>
                  </div>
                </div>
              );
            })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
