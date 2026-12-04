import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, BookOpen, Monitor, X } from 'lucide-react';
import {
  Course,
  CourseCategory,
  WeekDay,
  WeeklyScheduleItem,
} from '../types/course';
import { WEEK_DAYS } from '../data/initialSchedule';
import { BACKDROP_TRANSITION, MODAL_TRANSITION } from '../utils/motionPresets';

interface ScheduleSlotModalProps {
  isOpen: boolean;
  courses: Course[];
  existingItems: WeeklyScheduleItem[];
  editingItem: WeeklyScheduleItem | null;
  defaultDay?: WeekDay;
  onClose: () => void;
  onSave: (item: Omit<WeeklyScheduleItem, 'id'>, existingId?: string) => void;
}

function toMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export const ScheduleSlotModal: React.FC<ScheduleSlotModalProps> = ({
  isOpen,
  courses,
  existingItems,
  editingItem,
  defaultDay = 'sunday',
  onClose,
  onSave,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>('custom');
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [category, setCategory] = useState<CourseCategory>('theoretical');
  const [day, setDay] = useState<WeekDay>(defaultDay);
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('10:00');
  const [location, setLocation] = useState('');
  const [instructorOrNote, setInstructorOrNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (editingItem) {
      const matchedCourse = editingItem.courseId
        ? courses.find((c) => c.id === editingItem.courseId)
        : undefined;
      setSelectedCourseId(matchedCourse ? matchedCourse.id : 'custom');
      setCourseCode(editingItem.courseCode);
      setCourseTitle(editingItem.courseTitle);
      setCategory(editingItem.category);
      setDay(editingItem.day);
      setStartTime(editingItem.startTime);
      setEndTime(editingItem.endTime);
      setLocation(editingItem.location || '');
      setInstructorOrNote(editingItem.instructorOrNote || '');
    } else {
      const firstActive = courses.find((c) => c.status === 'in_progress') || courses[0];
      if (firstActive) {
        setSelectedCourseId(firstActive.id);
        setCourseCode(firstActive.code);
        setCourseTitle(firstActive.title);
        setCategory(firstActive.category);
        setLocation(firstActive.labLocation || firstActive.roomNumber || '');
      } else {
        setSelectedCourseId('custom');
        setCourseCode('');
        setCourseTitle('');
        setCategory('theoretical');
        setLocation('');
      }
      setDay(defaultDay);
      setStartTime('08:30');
      setEndTime('10:00');
      setInstructorOrNote('');
    }
    setError('');
  }, [isOpen, editingItem, defaultDay, courses]);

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

  const conflicts = useMemo(() => {
    const startMins = toMinutes(startTime);
    const endMins = toMinutes(endTime);
    if (endMins <= startMins) return [];
    return existingItems.filter((item) => {
      if (editingItem && item.id === editingItem.id) return false;
      if (item.day !== day) return false;
      const itemStart = toMinutes(item.startTime);
      const itemEnd = toMinutes(item.endTime);
      return startMins < itemEnd && endMins > itemStart;
    });
  }, [existingItems, editingItem, day, startTime, endTime]);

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
      setError('يرجى تحديد مادة من القائمة أو إدخال رمز المادة واسمها.');
      return;
    }
    if (toMinutes(endTime) <= toMinutes(startTime)) {
      setError('يجب أن يكون وقت الانتهاء بعد وقت البداية.');
      return;
    }

    onSave(
      {
        courseId: selectedCourseId !== 'custom' ? selectedCourseId : undefined,
        courseCode: courseCode.trim().toUpperCase(),
        courseTitle: courseTitle.trim(),
        category,
        day,
        startTime,
        endTime,
        location: location.trim() || undefined,
        instructorOrNote: instructorOrNote.trim() || undefined,
      },
      editingItem?.id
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
          aria-labelledby="schedule-slot-modal-title"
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
            id="schedule-slot-modal-title"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {editingItem ? 'تعديل حصة في جدول الأسبوع' : 'إضافة مادة إلى جدول الأسبوع'}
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

          {/* Choose from existing curriculum or custom */}
          <div>
            <label
              htmlFor="schedule-course-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              اختيار المادة من الخطة الدراسية
            </label>
            <select
              id="schedule-course-select"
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
              <option value="custom">إدخال مادة أو نشاط دراسي مخصص يدوياً</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="schedule-course-code"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                رمز المادة *
              </label>
              <input
                id="schedule-course-code"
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
                htmlFor="schedule-course-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                اسم المادة *
              </label>
              <input
                id="schedule-course-title"
                type="text"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="مثال: هياكل البيانات والخوارزميات"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>
          </div>

          {/* Session Type */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              نوع الحصة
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
                <span>محاضرة نظرية</span>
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
                <span>تطبيق عملي</span>
              </button>
            </div>
          </div>

          {/* Day & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="schedule-day"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                اليوم
              </label>
              <select
                id="schedule-day"
                value={day}
                onChange={(e) => setDay(e.target.value as WeekDay)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {WEEK_DAYS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="schedule-start"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                وقت البداية
              </label>
              <input
                id="schedule-start"
                type="time"
                dir="ltr"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>

            <div>
              <label
                htmlFor="schedule-end"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                وقت الانتهاء
              </label>
              <input
                id="schedule-end"
                type="time"
                dir="ltr"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>
          </div>

          {conflicts.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold">تنبيه بتعارض زمني في هذا اليوم:</p>
                <p>
                  يتداخل هذا التوقيت مع{' '}
                  {conflicts
                    .map((c) => `${c.courseTitle} (${c.startTime}–${c.endTime})`)
                    .join('، ')}
                  .
                </p>
              </div>
            </div>
          )}

          {/* Location & Note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="schedule-location"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                القاعة أو مقر العملي
              </label>
              <input
                id="schedule-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="مثال: قاعة B-204"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label
                htmlFor="schedule-note"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                ملاحظة / الشعبة (اختياري)
              </label>
              <input
                id="schedule-note"
                type="text"
                value={instructorOrNote}
                onChange={(e) => setInstructorOrNote(e.target.value)}
                placeholder="مثال: مجموعة أ أو اسم المحاضر"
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
              {editingItem ? 'حفظ التعديلات' : 'إضافة للجدول'}
            </button>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
