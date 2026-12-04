import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Clock,
  FilePlus2,
  FileText,
  ImagePlus,
  Minus,
  Monitor,
  MapPin,
  Mic,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  Course,
  CourseImageAttachment,
  CoursePdfAttachment,
  CourseStatus,
} from '../types/course';
import { formatFileSize } from '../utils/pdfStorage';
import { CourseStatusIndicator, STATUS_CONFIG } from './CourseStatusIndicator';
import { AuthenticatedCourseImage } from './AuthenticatedCourseImage';
import { ConfettiBurst } from './ConfettiBurst';
import { PrerequisitesTree } from './PrerequisitesTree';
import { CHECK_SPRING, FAST_TRANSITION, SETTLE_EASE } from '../utils/motionPresets';
import {
  formatArabicCredits,
  isValidCourseCredits,
  MAX_COURSE_CREDITS,
  MIN_COURSE_CREDITS,
  parseCreditsValue,
  sanitizeCreditsDigits,
} from '../utils/credits';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface CourseDetailPanelProps {
  course: Course | null;
  allCourses: Course[];
  authToken: string;
  canManageContent?: boolean;
  canTrackProgress?: boolean;
  canUseNotes?: boolean;
  onSelectCourse?: (courseId: string) => void;
  onClose: () => void;
  onUpdateStatus: (courseId: string, status: CourseStatus) => void;
  onUpdateProgress: (courseId: string, progress: number) => void;
  onToggleSyllabusItem: (courseId: string, itemId: string) => void;
  onUpdateNotes: (courseId: string, notes: string) => void;
  onUpdateGrade?: (courseId: string, gradePoints: number | undefined) => void;
  onUpdateCredits?: (courseId: string, credits: number) => void;
  onUpdateRoomNumber?: (courseId: string, roomNumber: string) => void;
  onDeleteCourse: (courseId: string) => void;
  onAttachPdf?: (courseId: string, file: File) => void;
  onPreviewPdf?: (attachment: CoursePdfAttachment, courseTitle: string) => void;
  onRemovePdf?: (courseId: string, attachmentId: string) => void;
  onAttachImage?: (courseId: string, file: File) => void;
  onPreviewImage?: (attachment: CourseImageAttachment, courseTitle: string) => void;
  onRemoveImage?: (courseId: string, attachmentId: string) => void;
  onUnauthorized?: () => void;
  isFullScreenModal?: boolean;
}

export const CourseDetailPanel: React.FC<CourseDetailPanelProps> = ({
  course,
  allCourses,
  authToken,
  canManageContent = false,
  canTrackProgress = true,
  canUseNotes = true,
  onSelectCourse,
  onClose,
  onUpdateStatus,
  onUpdateProgress,
  onToggleSyllabusItem,
  onUpdateNotes,
  onUpdateGrade,
  onUpdateCredits,
  onUpdateRoomNumber,
  onDeleteCourse,
  onAttachPdf,
  onPreviewPdf,
  onRemovePdf,
  onAttachImage,
  onPreviewImage,
  onRemoveImage,
  onUnauthorized,
  isFullScreenModal = false,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [speechLang, setSpeechLang] = useState<'ar-SA' | 'en-US'>('ar-SA');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [creditsDraft, setCreditsDraft] = useState(course ? String(course.credits) : '3');
  const [creditsError, setCreditsError] = useState<string | null>(null);
  const [roomDraft, setRoomDraft] = useState(course?.roomNumber || '');

  const panelPdfInputRef = useRef<HTMLInputElement | null>(null);
  const panelImageInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const notesRef = useRef<string>(course?.notes || '');
  const courseIdRef = useRef<string | null>(course?.id || null);
  const prevStatusRef = useRef<{ id: string | null; status: CourseStatus | null }>({
    id: course?.id || null,
    status: course?.status || null,
  });

  useEffect(() => {
    notesRef.current = course?.notes || '';
  }, [course?.notes]);

  useEffect(() => {
    if (course) {
      setCreditsDraft(String(course.credits));
      setCreditsError(null);
      setRoomDraft(course.roomNumber || '');
    }
  }, [course?.id, course?.credits, course?.roomNumber]);

  // Trigger confetti celebration when the current course transitions to 'completed'
  useEffect(() => {
    const currentId = course?.id || null;
    const currentStatus = course?.status || null;
    const prev = prevStatusRef.current;

    if (
      currentId &&
      prev.id === currentId &&
      prev.status !== null &&
      prev.status !== 'completed' &&
      currentStatus === 'completed'
    ) {
      setConfettiTrigger((n) => n + 1);
    }

    prevStatusRef.current = { id: currentId, status: currentStatus };
  }, [course?.id, course?.status]);

  // Stop active voice recording if the user switches courses or closes the panel
  useEffect(() => {
    const nextCourseId = course?.id || null;
    if (courseIdRef.current !== nextCourseId) {
      if (recognitionRef.current) {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
      setIsRecording(false);
      setInterimTranscript('');
      setVoiceError(null);
      setConfirmDelete(false);
      courseIdRef.current = nextCourseId;
    }
  }, [course?.id]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
  }, []);

  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsRecording(false);
    setInterimTranscript('');
  };

  const handleToggleVoiceRecording = () => {
    if (!course) return;

    if (isRecording) {
      stopRecording();
      return;
    }

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      setVoiceError(
        'متصفحك الحالي لا يدعم واجهة التعرف على الصوت (Web Speech API). يُرجى استخدام Chrome أو Edge.'
      );
      return;
    }

    setVoiceError(null);
    setInterimTranscript('');

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = speechLang;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalChunk += text;
          } else {
            interimChunk += text;
          }
        }

        setInterimTranscript(interimChunk.trim());

        if (finalChunk.trim()) {
          const currentNotes = notesRef.current.trim();
          const appended = currentNotes
            ? `${currentNotes}\n${finalChunk.trim()}`
            : finalChunk.trim();
          notesRef.current = appended;
          onUpdateNotes(course.id, appended);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('تم رفض إذن الميكروفون. يرجى السماح بالوصول للميكروفون من إعدادات المتصفح.');
        } else if (event.error === 'no-speech') {
          setVoiceError('لم يتم التقاط أي صوت. تأكد من الميكروفون وحاول التحدث بوضوح.');
        } else if (event.error !== 'aborted') {
          setVoiceError('تعذر إكمال التسجيل الصوتي. حاول مرة أخرى.');
        }
        setIsRecording(false);
        setInterimTranscript('');
      };

      recognition.onend = () => {
        setIsRecording(false);
        setInterimTranscript('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsRecording(true);
    } catch {
      setVoiceError('تعذر بدء التسجيل الصوتي في هذا المتصفح.');
      setIsRecording(false);
    }
  };

  if (!course) {
    return (
      <aside className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 text-center shadow-xs">
        <div className="mx-auto w-11 h-11 rounded-xl bg-sky-50 dark:bg-slate-800 flex items-center justify-center text-sky-700 dark:text-sky-300 mb-3">
          <BookOpen className="w-5 h-5" aria-hidden="true" />
        </div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
          تفاصيل المادة الدراسية
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          اختر أي مادة من القائمة لعرض توصيفها، إدارة نسبة الإنجاز، ومتابعة قائمة المواضيع أو التجارب العملية.
        </p>
      </aside>
    );
  }

  const completedTopics = course.syllabus.filter((item) => item.completed).length;
  const isPractical = course.category === 'practical';

  return (
    <aside
      className={`bg-white dark:bg-slate-900 ${
        isFullScreenModal
          ? 'h-full flex flex-col overflow-hidden'
          : 'border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs'
      }`}
    >
      <ConfettiBurst triggerKey={confettiTrigger} />
      {/* Header */}
      <div
        className={`p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 ${
          isFullScreenModal ? 'sticky top-0 z-10 bg-white dark:bg-slate-900 shrink-0' : ''
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
              {course.code}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
              {isPractical ? (
                <Monitor className="w-3.5 h-3.5 text-teal-600 dark:text-teal-300" aria-hidden="true" />
              ) : (
                <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              )}
              {isPractical ? 'مادة عملية' : 'مادة نظرية'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatArabicCredits(course.credits, true)}</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
            {course.title}
          </h2>
          <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {course.englishTitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة التفاصيل"
            className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-2.5 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <motion.div
        key={course.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={FAST_TRANSITION}
        className={`p-5 space-y-6 ${isFullScreenModal ? 'flex-1 overflow-y-auto pb-10' : ''}`}
      >

        {/* Description & Meta */}
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {course.description}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>السنة الدراسية: {course.year}</span>
            <span>الفصل: {course.semester === 1 ? 'الأول' : 'الثاني'}</span>
            {course.prerequisite && (
              <span>
                المتطلب السابق:{' '}
                <strong className="font-mono text-slate-700 dark:text-slate-200">
                  {course.prerequisite}
                </strong>
              </span>
            )}
          </div>
        </div>

        {/* Course Hours (Credits) Control - Supervisor ONLY */}
        {canManageContent && onUpdateCredits && (() => {
          const parsedDraft = parseCreditsValue(creditsDraft);
          const hasValidDraft = isValidCourseCredits(parsedDraft);
          const isDirty = hasValidDraft && parsedDraft !== course.credits;

          const commitDraft = () => {
            if (!isValidCourseCredits(parsedDraft)) {
              setCreditsError(
                `أدخل رقماً صحيحاً بين ${MIN_COURSE_CREDITS} و ${MAX_COURSE_CREDITS} ساعة.`
              );
              return;
            }
            setCreditsError(null);
            if (parsedDraft !== course.credits) {
              onUpdateCredits(course.id, parsedDraft);
            }
          };

          const stepCredits = (delta: number) => {
            const base = hasValidDraft ? parsedDraft : course.credits;
            const next = Math.max(
              MIN_COURSE_CREDITS,
              Math.min(MAX_COURSE_CREDITS, base + delta)
            );
            setCreditsDraft(String(next));
            setCreditsError(null);
            if (next !== course.credits) {
              onUpdateCredits(course.id, next);
            }
          };

          return (
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor={`detail-credits-${course.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                  <span>تحديد ساعات المادة (1 - {MAX_COURSE_CREDITS})</span>
                </label>

                <div className="flex items-center gap-2">
                  <div className="flex items-stretch rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden focus-within:ring-2 focus-within:ring-sky-500">
                    <button
                      type="button"
                      onClick={() => stepCredits(-1)}
                      disabled={
                        (hasValidDraft ? parsedDraft : course.credits) <= MIN_COURSE_CREDITS
                      }
                      aria-label="إنقاص ساعة"
                      className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors border-l border-slate-200 dark:border-slate-800"
                    >
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <input
                      id={`detail-credits-${course.id}`}
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={creditsDraft}
                      onChange={(e) => {
                        setCreditsDraft(sanitizeCreditsDigits(e.target.value));
                        if (creditsError) setCreditsError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitDraft();
                        }
                      }}
                      className="w-12 font-mono text-center bg-transparent px-1.5 py-1 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => stepCredits(1)}
                      disabled={
                        (hasValidDraft ? parsedDraft : course.credits) >= MAX_COURSE_CREDITS
                      }
                      aria-label="زيادة ساعة"
                      className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors border-r border-slate-200 dark:border-slate-800"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {isDirty && (
                    <button
                      type="button"
                      onClick={commitDraft}
                      className="px-2.5 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      حفظ
                    </button>
                  )}
                </div>
              </div>

              {creditsError && (
                <p role="alert" className="text-[11px] text-red-600 dark:text-red-400">
                  {creditsError}
                </p>
              )}
            </div>
          );
        })()}

        {/* Theoretical Course Room Number Display & Supervisor Editor */}
        {!isPractical && (course.roomNumber || (canManageContent && onUpdateRoomNumber)) && (
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
            {canManageContent && onUpdateRoomNumber ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <label
                  htmlFor={`detail-room-${course.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                  <span>رقم القاعة</span>
                </label>
                <div className="flex items-center gap-2 flex-1 min-w-[180px] justify-end">
                  <input
                    id={`detail-room-${course.id}`}
                    type="text"
                    value={roomDraft}
                    onChange={(e) => setRoomDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        onUpdateRoomNumber(course.id, roomDraft.trim());
                      }
                    }}
                    placeholder="مثال: A-101"
                    className="w-full max-w-[170px] font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {roomDraft.trim() !== (course.roomNumber || '') && (
                    <button
                      type="button"
                      onClick={() => onUpdateRoomNumber(course.id, roomDraft.trim())}
                      className="px-2.5 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      حفظ
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <MapPin className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>
                  رقم القاعة:{' '}
                  <strong className="font-mono text-slate-900 dark:text-slate-100">
                    {course.roomNumber}
                  </strong>
                </span>
              </div>
            )}
          </div>
        )}

        {/* Lab Environment Metadata for Practical Courses */}
        {isPractical && (course.labLocation || (course.tools && course.tools.length > 0)) && (
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
            {course.labLocation && (
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <MapPin className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                <span>مقر التطبيق العملي: {course.labLocation}</span>
              </div>
            )}
            {course.tools && course.tools.length > 0 && (
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <span className="text-slate-500 dark:text-slate-400">الأدوات والتقنيات: </span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {course.tools.join(' · ')}
                </span>
              </div>
            )}
          </div>
        )}

        {/* D3 Prerequisites Tree */}
        <PrerequisitesTree
          course={course}
          allCourses={allCourses}
          onSelectCourse={onSelectCourse}
        />

        {/* Status & Progress Control (Students only) */}
        {canTrackProgress && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                حالة المادة ونسبة الإنجاز
              </span>
              <CourseStatusIndicator status={course.status} progress={course.progress} compact />
            </div>

            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <motion.div
                className={`h-full w-full rounded-full ${
                  course.status === 'completed'
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : course.status === 'in_progress'
                      ? 'bg-sky-600 dark:bg-sky-500'
                      : 'bg-slate-400 dark:bg-slate-500'
                }`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.max(0, Math.min(100, course.progress)) / 100 }}
                transition={{ duration: 0.3, ease: SETTLE_EASE }}
                style={{ transformOrigin: 'right' }}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['pending', 'in_progress', 'completed'] as CourseStatus[]).map((statusKey) => {
                const active = course.status === statusKey;
                return (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => onUpdateStatus(course.id, statusKey)}
                    className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {STATUS_CONFIG[statusKey].label}
                  </button>
                );
              })}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-1.5">
                <label htmlFor={`progress-slider-${course.id}`}>تعديل التقدم يدوياً</label>
                <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {course.progress}%
                </span>
              </div>
              <input
                id={`progress-slider-${course.id}`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={course.progress}
                onChange={(e) => onUpdateProgress(course.id, Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>

            {onUpdateGrade && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <label
                  htmlFor={`grade-select-${course.id}`}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  التقدير الأكاديمي (لحساب المعدل الفصلي)
                </label>
                <select
                  id={`grade-select-${course.id}`}
                  value={typeof course.gradePoints === 'number' ? String(course.gradePoints) : ''}
                  onChange={(e) =>
                    onUpdateGrade(
                      course.id,
                      e.target.value === '' ? undefined : Number(e.target.value)
                    )
                  }
                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">غير مرصود</option>
                  <option value="4">A (4.0)</option>
                  <option value="3.7">A- (3.7)</option>
                  <option value="3.3">B+ (3.3)</option>
                  <option value="3">B (3.0)</option>
                  <option value="2.7">B- (2.7)</option>
                  <option value="2.3">C+ (2.3)</option>
                  <option value="2">C (2.0)</option>
                  <option value="1">D (1.0)</option>
                </select>
              </div>
            )}
          </div>
        )}

        {/* Interactive Syllabus / Lab Checklist */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isPractical ? 'قائمة التجارب والمهام العملية' : 'مفردات المنهج النظري'}
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {completedTopics}/{course.syllabus.length}
            </span>
          </div>

          {course.syllabus.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              لا توجد بنود تفصيلية مسجلة لهذه المادة.
            </p>
          ) : !canTrackProgress ? (
            <ol className="space-y-2.5">
              {course.syllabus.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3 py-2 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0"
                >
                  <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-400 tabular-nums mt-0.5 shrink-0">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    {item.title}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <ul className="space-y-2">
              {course.syllabus.map((item, idx) => (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, delay: Math.min(idx * 0.025, 0.2), ease: SETTLE_EASE }}
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.99 }}
                    onClick={() => onToggleSyllabusItem(course.id, item.id)}
                    className="w-full flex items-start gap-3 p-2.5 rounded-lg text-right border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    <motion.span
                      initial={false}
                      animate={{ scale: item.completed ? 1 : 0.96 }}
                      transition={CHECK_SPRING}
                      className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                        item.completed
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                      }`}
                    >
                      {item.completed && (
                        <motion.span
                          initial={{ scale: 0.4, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={CHECK_SPRING}
                          className="inline-flex items-center justify-center"
                        >
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </motion.span>
                      )}
                    </motion.span>
                    <span
                      className={`text-xs leading-relaxed ${
                        item.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {item.title}
                    </span>
                  </motion.button>
                </motion.li>
              ))}
            </ul>
          )}
        </div>

        {/* Attached PDF References (viewable by all; upload/remove Supervisor only) */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              ملفات ومراجع PDF المرفقة
            </h3>
            {canManageContent && onAttachPdf && (
              <>
                <input
                  ref={panelPdfInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onAttachPdf(course.id, file);
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => panelPdfInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors whitespace-nowrap"
                >
                  <FilePlus2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>إرفاق ملف PDF</span>
                </button>
              </>
            )}
          </div>

          {!course.pdfAttachments || course.pdfAttachments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              لا توجد ملفات PDF مرفقة لهذه المادة بعد.
            </p>
          ) : (
            <ul className="space-y-2">
              {course.pdfAttachments.map((att) => (
                <li
                  key={att.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50"
                >
                  <button
                    type="button"
                    onClick={() => onPreviewPdf?.(att, course.title)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-right hover:text-sky-700 dark:hover:text-sky-400 transition-colors"
                  >
                    <FileText
                      className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {att.name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatFileSize(att.size)}
                      </p>
                    </div>
                  </button>
                  {canManageContent && onRemovePdf && (
                    <button
                      type="button"
                      onClick={() => onRemovePdf(course.id, att.id)}
                      title={`إزالة ملف ${att.name}`}
                      aria-label={`إزالة ملف ${att.name}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Course Image Attachments */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                الصور المرفقة
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                الصيغ المدعومة: PNG، JPEG، WebP
              </p>
            </div>
            {canManageContent && onAttachImage && (
              <>
                <input
                  ref={panelImageInputRef}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const files = e.target.files ? Array.from(e.target.files) : [];
                    files.forEach((file) => {
                      onAttachImage(course.id, file);
                    });
                    e.target.value = '';
                  }}
                  className="hidden"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => panelImageInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>إرفاق صورة</span>
                </button>
              </>
            )}
          </div>

          {!course.imageAttachments || course.imageAttachments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              لا توجد صور مرفقة لهذه المادة بعد.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {course.imageAttachments.map((imgAtt) => (
                <div
                  key={imgAtt.id}
                  className="group relative rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => onPreviewImage?.(imgAtt, course.title)}
                    title={`عرض صورة ${imgAtt.name}`}
                    className="w-full text-right block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                  >
                    <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
                      <AuthenticatedCourseImage
                        attachment={imgAtt}
                        token={authToken}
                        onUnauthorized={onUnauthorized}
                        className="w-full h-full object-cover transition-transform duration-150 group-hover:scale-105"
                      />
                    </div>
                    <div className="px-2 py-1.5 space-y-0.5">
                      <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {imgAtt.name}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatFileSize(imgAtt.size)}
                      </p>
                    </div>
                  </button>
                  {canManageContent && onRemoveImage && (
                    <button
                      type="button"
                      onClick={() => onRemoveImage(course.id, imgAtt.id)}
                      title={`إزالة صورة ${imgAtt.name}`}
                      aria-label={`إزالة صورة ${imgAtt.name}`}
                      className="absolute top-1.5 left-1.5 p-1 rounded-md bg-slate-900/75 hover:bg-red-600 text-white transition-colors shadow-xs"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notes + Voice Recording (Students ONLY) */}
        {canUseNotes && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={`notes-${course.id}`}
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              ملاحظات الطالب
            </label>

            <div className="flex items-center gap-1.5">
              <select
                value={speechLang}
                onChange={(e) => setSpeechLang(e.target.value as 'ar-SA' | 'en-US')}
                disabled={isRecording}
                aria-label="لغة التسجيل الصوتي"
                className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="ar-SA">العربية</option>
                <option value="en-US">EN</option>
              </select>

              <button
                type="button"
                onClick={handleToggleVoiceRecording}
                aria-pressed={isRecording}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isRecording
                    ? 'bg-red-600 hover:bg-red-700 text-white border-red-600'
                    : 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-sky-950/50'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>إيقاف التسجيل</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>تسجيل صوتي</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {isRecording && (
            <div className="px-3 py-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 text-xs text-sky-800 dark:text-sky-300">
              <span className="font-semibold">جاري الاستماع والتحويل إلى نص: </span>
              <span>{interimTranscript || 'تحدث الآن لإضافة الملاحظة...'}</span>
            </div>
          )}

          {voiceError && (
            <div
              role="alert"
              className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{voiceError}</span>
            </div>
          )}

            <textarea
              id={`notes-${course.id}`}
              rows={4}
              value={course.notes || ''}
              onChange={(e) => onUpdateNotes(course.id, e.target.value)}
              placeholder="أضف مواعيد الاختبارات، روابط المراجع، أو استخدم زر التسجيل الصوتي..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 leading-relaxed"
            />
          </div>
        )}

        {/* Delete course (Supervisor ONLY) */}
        {canManageContent && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            {confirmDelete ? (
              <div className="w-full flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900">
                <span className="text-xs font-medium text-red-700 dark:text-red-300">
                  هل تريد حذف هذه المادة نهائياً؟
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete(false);
                      onDeleteCourse(course.id);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors"
                  >
                    تأكيد الحذف
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                حذف المادة
              </button>
            )}
          </div>
        )}
      </motion.div>
    </aside>
  );
};
