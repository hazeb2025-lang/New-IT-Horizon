import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, BookOpen, Monitor, X } from 'lucide-react';
import {
  Course,
  CourseCategory,
  ExamPeriod,
  ExamScheduleItem,
} from '../types/course';
import { BACKDROP_TRANSITION, MODAL_TRANSITION } from '../utils/motionPresets';

interface ExamSlotModalProps {
  isOpen: boolean;
  courses: Course[];
  existingExams: ExamScheduleItem[];
  editingExam: ExamScheduleItem | null;
  defaultPeriod?: ExamPeriod;
  onClose: () => void;
  onSave: (item: Omit<ExamScheduleItem, 'id'>, existingId?: string) => void;
}

function toMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export const ExamSlotModal: React.FC<ExamSlotModalProps> = ({
  isOpen,
  courses,
  existingExams,
  editingExam,
  defaultPeriod = 'monthly',
  onClose,
  onSave,
}) => {
  const [period, setPeriod] = useState<ExamPeriod>(defaultPeriod);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('custom');
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [category, setCategory] = useState<CourseCategory>('theoretical');
  const [examDate, setExamDate] = useState('2026-12-10');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [location, setLocation] = useState('');
  const [seatOrGroup, setSeatOrGroup] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (editingExam) {
      const matched = editingExam.courseId
        ? courses.find((c) => c.id === editingExam.courseId)
        : undefined;
      setPeriod(editingExam.period);
      setSelectedCourseId(matched ? matched.id : 'custom');
      setCourseCode(editingExam.courseCode);
      setCourseTitle(editingExam.courseTitle);
      setCategory(editingExam.category);
      setExamDate(editingExam.examDate);
      setStartTime(editingExam.startTime);
      setEndTime(editingExam.endTime);
      setLocation(editingExam.location || '');
      setSeatOrGroup(editingExam.seatOrGroup || '');
    } else {
      setPeriod(defaultPeriod);
      const firstActive =
        courses.find((c) => c.status === 'in_progress') || courses[0];
      if (firstActive) {
        setSelectedCourseId(firstActive.id);
        setCourseCode(firstActive.code);
        setCourseTitle(firstActive.title);
        setCategory(firstActive.category);
        setLocation(firstActive.labLocation || '');
      } else {
        setSelectedCourseId('custom');
        setCourseCode('');
        setCourseTitle('');
        setCategory('theoretical');
        setLocation('');
      }
      setExamDate(defaultPeriod === 'monthly' ? '2026-12-10' : '2027-01-15');
      setStartTime('09:00');
      setEndTime(defaultPeriod === 'monthly' ? '10:30' : '11:30');
      setSeatOrGroup('');
    }
    setError('');
  }, [isOpen, editingExam, defaultPeriod, courses]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const inProgressCourses = useMemo(
    () => courses.filter((c) => c.status === 'in_progress'),
    [courses]
  );
  const otherCourses = useMemo(
    () => courses.filter((c) => c.status !== 'in_progress'),
    [courses]
  );

  const sameDateConflicts = useMemo(() => {
    if (!examDate) return { overlaps: [] as ExamScheduleItem[], sameDay: [] as ExamScheduleItem[] };
    const startM = toMinutes(startTime);
    const endM = toMinutes(endTime);
    const sameDayAll = existingExams.filter((ex) => {
      if (editingExam && ex.id === editingExam.id) return false;
      return ex.examDate === examDate;
    });
    const overlaps =
      endM > startM
        ? sameDayAll.filter(
            (ex) => startM < toMinutes(ex.endTime) && endM > toMinutes(ex.startTime)
          )
        : [];
    const overlapIds = new Set(overlaps.map((o) => o.id));
    const sameDay = sameDayAll.filter((ex) => !overlapIds.has(ex.id));
    return { overlaps, sameDay };
  }, [existingExams, editingExam, examDate, startTime, endTime]);

  const handleCourseSelectChange = (val: string) => {
    setSelectedCourseId(val);
    if (val === 'custom') {
      setCourseCode('');
      setCourseTitle('');
      return;
    }
    const found = courses.find((c) => c.id === val);
    if (found) {
      setCourseCode(found.code);
      setCourseTitle(found.title);
      setCategory(found.category);
      const defaultLoc = found.labLocation || found.roomNumber;
      if (defaultLoc) {
        setLocation(defaultLoc);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim() || !courseTitle.trim()) {
      setError('يرجى تحديد مادة من الخطة أو إدخال رمز المادة واسمها.');
      return;
    }
    if (!examDate) {
      setError('يرجى تحديد تاريخ الاختبار.');
      return;
    }
    if (toMinutes(endTime) <= toMinutes(startTime)) {
      setError('يجب أن يكون وقت انتهاء الاختبار بعد وقت البداية.');
      return;
    }

    onSave(
      {
        period,
        courseId: selectedCourseId !== 'custom' ? selectedCourseId : undefined,
        courseCode: courseCode.trim().toUpperCase(),
        courseTitle: courseTitle.trim(),
        category,
        examDate,
        startTime,
        endTime,
        location: location.trim() || undefined,
        seatOrGroup: seatOrGroup.trim() || undefined,
      },
      editingExam?.id
    );
    onClose();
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
          aria-labelledby="exam-slot-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={MODAL_TRANSITION}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden"
          >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2
            id="exam-slot-modal-title"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {editingExam ? 'تعديل موعد اختبار' : 'إضافة اختبار جديد للجدول'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {/* Exam Period (Monthly vs Final) */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              الجدول المستهدف
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setPeriod('monthly')}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                  period === 'monthly'
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                الاختبارات الشهرية
              </button>
              <button
                type="button"
                onClick={() => setPeriod('final')}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                  period === 'final'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                الاختبارات النهائية
              </button>
            </div>
          </div>

          {/* Course picker */}
          <div>
            <label
              htmlFor="exam-course-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              اختيار المادة من الخطة الدراسية
            </label>
            <select
              id="exam-course-select"
              value={selectedCourseId}
              onChange={(e) => handleCourseSelectChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {inProgressCourses.length > 0 && (
                <optgroup label="المواد قيد الدراسة حالياً">
                  {inProgressCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {otherCourses.length > 0 && (
                <optgroup label="باقي مواد الخطة الدراسية">
                  {otherCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </optgroup>
              )}
              <option value="custom">إدخال مادة مخصصة يدوياً</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="exam-course-code"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                رمز المادة *
              </label>
              <input
                id="exam-course-code"
                type="text"
                dir="ltr"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                placeholder="CS201"
                className="w-full font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="exam-course-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                اسم المادة *
              </label>
              <input
                id="exam-course-title"
                type="text"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="مثال: هياكل البيانات والخوارزميات"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>
          </div>

          {/* Exam Nature (Theoretical vs Practical) */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              نوع الاختبار
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setCategory('theoretical')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                  category === 'theoretical'
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>اختبار نظري</span>
              </button>
              <button
                type="button"
                onClick={() => setCategory('practical')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                  category === 'practical'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                <span>اختبار عملي</span>
              </button>
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="exam-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                تاريخ الاختبار *
              </label>
              <input
                id="exam-date"
                type="date"
                dir="ltr"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>

            <div>
              <label
                htmlFor="exam-start"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                وقت البداية
              </label>
              <input
                id="exam-start"
                type="time"
                dir="ltr"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>

            <div>
              <label
                htmlFor="exam-end"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                وقت الانتهاء
              </label>
              <input
                id="exam-end"
                type="time"
                dir="ltr"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>
          </div>

          {(sameDateConflicts.overlaps.length > 0 || sameDateConflicts.sameDay.length > 0) && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                {sameDateConflicts.overlaps.length > 0 && (
                  <p className="font-semibold">
                    تعارض وقت مع اختبار:{' '}
                    {sameDateConflicts.overlaps
                      .map((e) => `${e.courseTitle} (${e.startTime}–${e.endTime})`)
                      .join('، ')}
                  </p>
                )}
                {sameDateConflicts.sameDay.length > 0 && (
                  <p>
                    ملاحظة: يوجد اختبار آخر في نفس اليوم ({sameDateConflicts.sameDay.map((e) => e.courseCode).join('، ')}).
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Location & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="exam-location"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                القاعة أو مقر العملي
              </label>
              <input
                id="exam-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="مثال: قاعة الامتحانات B-101"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label
                htmlFor="exam-note"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                المقرّر / رقم الجلوس (اختياري)
              </label>
              <input
                id="exam-note"
                type="text"
                value={seatOrGroup}
                onChange={(e) => setSeatOrGroup(e.target.value)}
                placeholder="مثال: الفصول 1-4 أو مجموعة ب"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors"
            >
              {editingExam ? 'حفظ التعديلات' : 'إضافة للاختبارات'}
            </button>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
