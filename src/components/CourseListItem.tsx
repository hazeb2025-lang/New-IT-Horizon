import React, { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import {
  BookOpen,
  FilePlus2,
  FileText,
  ImagePlus,
  Monitor,
  MapPin,
  Trash2,
  X,
} from 'lucide-react';
import {
  Course,
  CourseImageAttachment,
  CoursePdfAttachment,
} from '../types/course';
import { formatFileSize } from '../utils/pdfStorage';
import { CourseStatusIndicator } from './CourseStatusIndicator';
import { AuthenticatedCourseImage } from './AuthenticatedCourseImage';
import { FAST_TRANSITION } from '../utils/motionPresets';
import { formatArabicCredits } from '../utils/credits';

interface CourseListItemProps {
  course: Course;
  index?: number;
  isSelected: boolean;
  authToken: string;
  canManageContent?: boolean;
  canTrackProgress?: boolean;
  onSelect: (course: Course) => void;
  onCycleStatus: (courseId: string) => void;
  onDelete: (courseId: string) => void;
  onAttachPdf: (courseId: string, file: File) => void;
  onPreviewPdf: (attachment: CoursePdfAttachment, courseTitle: string) => void;
  onRemovePdf?: (courseId: string, attachmentId: string) => void;
  onAttachImage?: (courseId: string, file: File) => void;
  onPreviewImage?: (attachment: CourseImageAttachment, courseTitle: string) => void;
  onRemoveImage?: (courseId: string, attachmentId: string) => void;
  onUnauthorized?: () => void;
}

export const CourseListItem: React.FC<CourseListItemProps> = ({
  course,
  index = 0,
  isSelected,
  authToken,
  canManageContent = false,
  canTrackProgress = true,
  onSelect,
  onCycleStatus,
  onDelete,
  onAttachPdf,
  onPreviewPdf,
  onRemovePdf,
  onAttachImage,
  onPreviewImage,
  onRemoveImage,
  onUnauthorized,
}) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const isPractical = course.category === 'practical';
  const attachments = course.pdfAttachments || [];
  const imageAttachments = course.imageAttachments || [];
  const prefersReducedMotion = useReducedMotion();

  const mouseX = useMotionValue(-999);
  const mouseY = useMotionValue(-999);
  const spotlightBackground = useMotionTemplate`radial-gradient(280px circle at ${mouseX}px ${mouseY}px, ${
    isPractical ? 'rgba(217, 119, 6, 0.11)' : 'rgba(15, 150, 135, 0.12)'
  }, transparent 72%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const handleStatusClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCycleStatus(course.id);
  };

  const handlePdfInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onAttachPdf(course.id, file);
    }
    e.target.value = '';
  };

  const handleImageInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    files.forEach((file) => {
      onAttachImage?.(course.id, file);
    });
    e.target.value = '';
  };

  const clampedProgress = Math.max(0, Math.min(100, course.progress || 0));
  const staggerDelay = prefersReducedMotion ? 0 : Math.min(index, 7) * 0.028;

  return (
    <motion.div
      layout="position"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...FAST_TRANSITION, delay: staggerDelay }}
      whileHover={prefersReducedMotion ? undefined : { y: -3 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.992 }}
      onMouseMove={handleMouseMove}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(course)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(course);
        }
      }}
      aria-pressed={isSelected}
      className={`group/card relative overflow-hidden w-full text-right p-4 sm:p-5 rounded-2xl border backdrop-blur-md transition-[border-color,box-shadow,background-color] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
        isSelected
          ? 'bg-gradient-to-bl from-sky-50/95 via-white/95 to-white dark:from-sky-950/50 dark:via-slate-900/95 dark:to-slate-900 border-sky-600/85 dark:border-sky-400/80 shadow-[0_12px_30px_-10px_rgba(0,121,107,0.28)] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.65)] ring-1 ring-inset ring-white/80 dark:ring-sky-400/20'
          : 'bg-white/92 dark:bg-slate-900/88 border-slate-200/85 dark:border-slate-800/90 hover:border-sky-400/75 dark:hover:border-sky-600/60 shadow-[0_4px_14px_-6px_rgba(12,34,32,0.08)] hover:shadow-[0_14px_28px_-12px_rgba(0,121,107,0.2)] dark:shadow-[0_4px_16px_-6px_rgba(0,0,0,0.4)] dark:hover:shadow-[0_14px_30px_-10px_rgba(0,0,0,0.65)] ring-1 ring-inset ring-white/70 dark:ring-white/[0.04]'
      }`}
    >
      {/* Top Precision Progress Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[2.5px] bg-slate-100/80 dark:bg-slate-800/60"
      >
        <div
          style={{
            transform: `scaleX(${clampedProgress / 100})`,
            transformOrigin: 'right',
          }}
          className={`h-full w-full transition-transform duration-300 ease-out ${
            clampedProgress >= 100
              ? 'bg-gradient-to-l from-emerald-500 to-teal-400'
              : isPractical
              ? 'bg-gradient-to-l from-amber-500 to-amber-300'
              : 'bg-gradient-to-l from-sky-600 to-sky-400'
          }`}
        />
      </div>

      {/* Interactive Pointer Spotlight Sheen */}
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ background: spotlightBackground }}
          className="pointer-events-none absolute inset-0 opacity-0 group-hover/card:opacity-100 transition-opacity duration-300"
        />
      )}

      {/* Subtle Ambient Corner Wash on Active Selection */}
      {isSelected && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -left-12 w-36 h-36 rounded-full bg-sky-400/15 dark:bg-sky-400/12 blur-2xl"
        />
      )}

      <div className="relative z-10">
      {canManageContent && (
        <>
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onClick={(e) => e.stopPropagation()}
            onChange={handlePdfInputChange}
            className="hidden"
            aria-hidden="true"
          />
          <input
            ref={imageInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
            onClick={(e) => e.stopPropagation()}
            onChange={handleImageInputChange}
            className="hidden"
            aria-hidden="true"
          />
        </>
      )}

      {/* Top App Card Row: Course Title & Metadata (Right in RTL) + Subject Square Tile (Left in RTL) */}
      <div className="flex items-start justify-between gap-3.5">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
            {course.title}
          </h3>

          {/* Unboxed Clean Metadata Line */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span
              className={`font-semibold ${
                isPractical
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-sky-700 dark:text-sky-300'
              }`}
            >
              {isPractical ? 'مقرر عملي' : 'مقرر نظري'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatArabicCredits(course.credits)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              السنة {course.year} / فصل {course.semester}
            </span>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
            {course.description}
          </p>

          {/* Theoretical Room Number or Practical Lab */}
          {!isPractical && course.roomNumber && (
            <div className="pt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>
                  رقم القاعة:{' '}
                  <strong className="font-mono text-slate-700 dark:text-slate-200">
                    {course.roomNumber}
                  </strong>
                </span>
              </span>
            </div>
          )}

          {isPractical && (course.labLocation || (course.tools && course.tools.length > 0)) && (
            <div className="pt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              {course.labLocation && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>{course.labLocation}</span>
                </span>
              )}
              {course.tools && course.tools.length > 0 && (
                <span className="font-mono text-slate-600 dark:text-slate-300">
                  {course.tools.slice(0, 3).join(' · ')}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Left-Side Subject Square Graphic Tile (Elevated Glass Medallion) */}
        <div
          className={`w-16 h-14 rounded-xl shrink-0 flex flex-col items-center justify-center gap-0.5 border transition-transform duration-200 group-hover/card:scale-105 group-hover/card:-translate-y-0.5 ${
            isPractical
              ? 'bg-gradient-to-br from-amber-50 via-amber-100/75 to-orange-100/60 dark:from-amber-900/45 dark:via-amber-950/65 dark:to-slate-900 border-amber-200/90 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 shadow-[0_4px_10px_-4px_rgba(217,119,6,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]'
              : 'bg-gradient-to-br from-sky-50 via-sky-100/75 to-teal-100/60 dark:from-sky-900/45 dark:via-sky-950/65 dark:to-slate-900 border-sky-200/90 dark:border-sky-800/60 text-sky-700 dark:text-sky-300 shadow-[0_4px_10px_-4px_rgba(0,121,107,0.22),inset_0_1px_1px_rgba(255,255,255,0.85)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.12)]'
          }`}
        >
          {isPractical ? (
            <Monitor className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover/card:scale-110" aria-hidden="true" />
          ) : (
            <BookOpen className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover/card:scale-110" aria-hidden="true" />
          )}
          <span className="font-mono text-[10px] font-bold tracking-tight">
            {course.code}
          </span>
        </div>
      </div>

      {/* Attached PDFs */}
      {attachments.length > 0 && (
        <div
          className="pt-2.5 flex flex-wrap items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <AnimatePresence initial={false}>
            {attachments.map((att) => (
              <motion.div
                key={att.id}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={FAST_TRANSITION}
                className="inline-flex items-center max-w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPreviewPdf(att, course.title);
                  }}
                  title={`عرض ملف ${att.name}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-w-0"
                >
                  <FileText
                    className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-[160px] font-medium">{att.name}</span>
                  <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                    {formatFileSize(att.size)}
                  </span>
                </button>
                {canManageContent && onRemovePdf && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemovePdf(course.id, att.id);
                    }}
                    title={`إزالة ${att.name}`}
                    aria-label={`إزالة ملف ${att.name}`}
                    className="px-1.5 py-1 text-slate-400 hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border-r border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Attached Images */}
      {imageAttachments.length > 0 && (
        <div
          className="pt-2.5 flex flex-wrap items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <AnimatePresence initial={false}>
            {imageAttachments.map((imgAtt) => (
              <motion.div
                key={imgAtt.id}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={FAST_TRANSITION}
                className="relative group w-14 h-14 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPreviewImage?.(imgAtt, course.title);
                  }}
                  title={`عرض صورة ${imgAtt.name}`}
                  aria-label={`عرض صورة ${imgAtt.name}`}
                  className="w-full h-full block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                >
                  <AuthenticatedCourseImage
                    attachment={imgAtt}
                    token={authToken}
                    onUnauthorized={onUnauthorized}
                    className="w-full h-full object-cover transition-transform duration-150 group-hover:scale-105"
                  />
                </button>
                {canManageContent && onRemoveImage && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveImage(course.id, imgAtt.id);
                    }}
                    title={`إزالة صورة ${imgAtt.name}`}
                    aria-label={`إزالة صورة ${imgAtt.name}`}
                    className="absolute top-1 left-1 w-5 h-5 rounded-full bg-slate-900/75 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-xs"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Bottom Progress & Supervisor Actions Bar */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <CourseStatusIndicator
          status={course.status}
          progress={course.progress}
          onCycleStatus={canTrackProgress ? handleStatusClick : undefined}
        />

        {canManageContent && (
          <div className="flex flex-wrap items-center gap-2">
            {onAttachImage && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  imageInputRef.current?.click();
                }}
                title={`إرفاق صورة (PNG، JPEG، WebP) لمادة ${course.title}`}
                aria-label={`إرفاق صورة لمادة ${course.title}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
              >
                <ImagePlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>إرفاق صورة</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                pdfInputRef.current?.click();
              }}
              title={`إرفاق ملف PDF لمادة ${course.title}`}
              aria-label={`إرفاق ملف PDF لمادة ${course.title}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-rose-700 dark:hover:text-rose-400 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
              <span>إرفاق PDF</span>
            </button>

            {confirmingDelete ? (
              <div
                className="flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmingDelete(false);
                    onDelete(course.id);
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  حذف
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmingDelete(false);
                  }}
                  className="px-2 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  إلغاء
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmingDelete(true);
                }}
                title={`حذف مادة ${course.title}`}
                aria-label={`حذف مادة ${course.title}`}
                className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
      </div>
    </motion.div>
  );
};
