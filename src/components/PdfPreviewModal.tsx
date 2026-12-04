import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Download, FileText, X } from 'lucide-react';
import { CoursePdfAttachment } from '../types/course';
import { formatFileSize } from '../utils/pdfStorage';
import { BACKDROP_TRANSITION, MODAL_TRANSITION } from '../utils/motionPresets';

interface PdfPreviewModalProps {
  attachment: CoursePdfAttachment | null;
  courseTitle?: string;
  token: string;
  onClose: () => void;
  onUnauthorized?: () => void;
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  attachment,
  courseTitle,
  token,
  onClose,
  onUnauthorized,
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!attachment) {
      setBlobUrl(null);
      setError(null);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/portal/pdfs/${encodeURIComponent(attachment.id)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Requested-With': 'XMLHttpRequest',
      },
    })
      .then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          throw new Error('انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.');
        }
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || 'لم يتم العثور على ملف PDF المطلوب.');
        }
        const buf = await res.arrayBuffer();
        return new Blob([buf], { type: 'application/pdf' });
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'تعذر فتح ملف PDF في المتصفح.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [attachment, token]);

  useEffect(() => {
    if (!attachment) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [attachment, onClose]);

  return (
    <AnimatePresence>
      {attachment && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-preview-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={MODAL_TRANSITION}
            className="w-full max-w-5xl h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden"
          >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0 flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="pdf-preview-title"
                className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate"
              >
                {attachment.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {courseTitle ? `${courseTitle} · ` : ''}
                <span className="font-mono tabular-nums">{formatFileSize(attachment.size)}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {blobUrl && (
              <a
                href={blobUrl}
                download={attachment.name}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>تحميل PDF</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق عارض الملف"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="flex-1 bg-slate-100 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
          {loading && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              جاري تحميل ملف PDF...
            </p>
          )}
          {error && (
            <div className="max-w-md p-5 m-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400 mx-auto" aria-hidden="true" />
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                {error}
              </p>
            </div>
          )}
          {!loading && !error && blobUrl && (
            <iframe
              src={blobUrl}
              title={attachment.name}
              className="w-full h-full border-0"
            />
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
