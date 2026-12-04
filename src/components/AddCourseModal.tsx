import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, X } from 'lucide-react';
import { AcademicYear, Course, CourseCategory } from '../types/course';
import { BACKDROP_TRANSITION, MODAL_TRANSITION } from '../utils/motionPresets';
import {
  isValidCourseCredits,
  MAX_COURSE_CREDITS,
  MIN_COURSE_CREDITS,
  parseCreditsValue,
  sanitizeCreditsDigits,
} from '../utils/credits';

interface AddCourseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCourse: (course: Course) => void;
}

export const AddCourseModal: React.FC<AddCourseModalProps> = ({
  isOpen,
  onClose,
  onAddCourse,
}) => {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [englishTitle, setEnglishTitle] = useState('');
  const [category, setCategory] = useState<CourseCategory>('theoretical');
  const [year, setYear] = useState<AcademicYear>(1);
  const [semester, setSemester] = useState<1 | 2>(1);
  const [creditsInput, setCreditsInput] = useState('3');
  const [description, setDescription] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [labLocation, setLabLocation] = useState('');
  const [toolsInput, setToolsInput] = useState('');
  const [syllabusInput, setSyllabusInput] = useState('');
  const [error, setError] = useState('');

  const parsedCredits = parseCreditsValue(creditsInput);

  const handleAdjustCredits = (delta: number) => {
    const base =
      parsedCredits !== null
        ? Math.max(MIN_COURSE_CREDITS, Math.min(MAX_COURSE_CREDITS, parsedCredits))
        : 3;
    const next = Math.max(MIN_COURSE_CREDITS, Math.min(MAX_COURSE_CREDITS, base + delta));
    setCreditsInput(String(next));
    if (error) setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) {
      setError('يرجى إدخال رمز المادة واسمها على الأقل.');
      return;
    }

    const validatedCredits = parseCreditsValue(creditsInput);
    if (!isValidCourseCredits(validatedCredits)) {
      setError(
        `يرجى تحديد عدد ساعات صحيح للمادة (من ${MIN_COURSE_CREDITS} إلى ${MAX_COURSE_CREDITS} ساعة).`
      );
      return;
    }

    const syllabusLines = syllabusInput
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const tools = toolsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const id = `custom-${Date.now()}`;
    const newCourse: Course = {
      id,
      code: code.trim().toUpperCase(),
      title: title.trim(),
      englishTitle: englishTitle.trim() || code.trim().toUpperCase(),
      category,
      year,
      semester,
      credits: validatedCredits,
      status: 'pending',
      progress: 0,
      description:
        description.trim() ||
        (category === 'practical'
          ? 'مادة عملية تطبيقية ضمن مسار تخصص تقنية المعلومات.'
          : 'مادة نظرية تأسيسية ضمن مسار تخصص تقنية المعلومات.'),
      roomNumber: category === 'theoretical' ? roomNumber.trim() || undefined : undefined,
      labLocation: category === 'practical' ? labLocation.trim() || 'مقر العملي العام' : undefined,
      tools: category === 'practical' && tools.length > 0 ? tools : undefined,
      syllabus: syllabusLines.map((line, idx) => ({
        id: `${id}-topic-${idx}`,
        title: line,
        completed: false,
      })),
      isCustom: true,
    };

    onAddCourse(newCourse);
    setCode('');
    setTitle('');
    setEnglishTitle('');
    setCreditsInput('3');
    setDescription('');
    setRoomNumber('');
    setLabLocation('');
    setToolsInput('');
    setSyllabusInput('');
    setError('');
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-course-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={MODAL_TRANSITION}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden"
          >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="add-course-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
            إضافة مادة دراسية جديدة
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Category classification selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              تصنيف المادة
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setCategory('theoretical')}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                  category === 'theoretical'
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                مادة نظرية
              </button>
              <button
                type="button"
                onClick={() => setCategory('practical')}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                  category === 'practical'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                مادة عملية
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="course-code"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                رمز المادة *
              </label>
              <input
                id="course-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="IT310"
                className="w-full font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="course-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                اسم المادة (بالعربية) *
              </label>
              <input
                id="course-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: أمن التطبيقات السحابية"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="course-en-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              الاسم بالإنجليزية (اختياري)
            </label>
            <input
              id="course-en-title"
              type="text"
              dir="ltr"
              value={englishTitle}
              onChange={(e) => setEnglishTitle(e.target.value)}
              placeholder="Cloud Application Security"
              className="w-full font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="course-year"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                السنة الدراسية
              </label>
              <select
                id="course-year"
                value={year}
                onChange={(e) => setYear(Number(e.target.value) as AcademicYear)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value={1}>السنة الأولى</option>
                <option value={2}>السنة الثانية</option>
                <option value={3}>السنة الثالثة</option>
                <option value={4}>السنة الرابعة</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="course-semester"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                الفصل
              </label>
              <select
                id="course-semester"
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value) as 1 | 2)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value={1}>الأول</option>
                <option value={2}>الثاني</option>
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label
                htmlFor="course-credits"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                عدد الساعات (1 - {MAX_COURSE_CREDITS})
              </label>
              <div className="flex items-stretch rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden focus-within:ring-2 focus-within:ring-sky-500">
                <button
                  type="button"
                  onClick={() => handleAdjustCredits(-1)}
                  disabled={parsedCredits !== null && parsedCredits <= MIN_COURSE_CREDITS}
                  aria-label="إنقاص ساعة"
                  className="px-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors border-l border-slate-200 dark:border-slate-800"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <input
                  id="course-credits"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={creditsInput}
                  onChange={(e) => {
                    setCreditsInput(sanitizeCreditsDigits(e.target.value));
                    if (error) setError('');
                  }}
                  placeholder="3"
                  className="w-full min-w-0 font-mono text-center bg-transparent px-2 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => handleAdjustCredits(1)}
                  disabled={parsedCredits !== null && parsedCredits >= MAX_COURSE_CREDITS}
                  aria-label="زيادة ساعة"
                  className="px-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors border-r border-slate-200 dark:border-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {category === 'theoretical' && (
            <div>
              <label
                htmlFor="course-room-number"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                رقم القاعة (اختياري)
              </label>
              <input
                id="course-room-number"
                type="text"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="مثال: A-101 أو قاعة B-204"
                className="w-full font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          )}

          {category === 'practical' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="lab-location"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  قاعة العملي
                </label>
                <input
                  id="lab-location"
                  type="text"
                  value={labLocation}
                  onChange={(e) => setLabLocation(e.target.value)}
                  placeholder="قاعة عملي الشبكات 2"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label
                  htmlFor="lab-tools"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  الأدوات المستخدمة (مفصولة بفاصلة)
                </label>
                <input
                  id="lab-tools"
                  type="text"
                  dir="ltr"
                  value={toolsInput}
                  onChange={(e) => setToolsInput(e.target.value)}
                  placeholder="Docker, Python, Linux"
                  className="w-full font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="course-desc"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              وصف مختصر للمادة
            </label>
            <textarea
              id="course-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="نبذة عن محاور المادة والمهارات المكتسبة..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label
              htmlFor="course-syllabus"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              {category === 'practical'
                ? 'التجارب العملية (كل تجربة في سطر)'
                : 'مفردات المنهج (كل موضوع في سطر)'}
            </label>
            <textarea
              id="course-syllabus"
              rows={3}
              value={syllabusInput}
              onChange={(e) => setSyllabusInput(e.target.value)}
              placeholder="الموضوع الأول&#10;الموضوع الثاني&#10;الموضوع الثالث"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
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
              حفظ المادة
            </button>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
