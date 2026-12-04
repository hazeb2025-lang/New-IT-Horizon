import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, CircleDashed, Clock3 } from 'lucide-react';
import { CourseStatus } from '../types/course';
import { SETTLE_EASE } from '../utils/motionPresets';

interface CourseStatusIndicatorProps {
  status: CourseStatus;
  progress: number;
  onCycleStatus?: (e: React.MouseEvent) => void;
  compact?: boolean;
}

export const STATUS_CONFIG: Record<
  CourseStatus,
  {
    label: string;
    nextLabel: string;
    textColor: string;
    barColor: string;
    trackColor: string;
    hoverBg: string;
  }
> = {
  completed: {
    label: 'مكتملة',
    nextLabel: 'انقر لإعادة التعيين إلى قيد الانتظار',
    textColor: 'text-emerald-700 dark:text-emerald-400',
    barColor: 'bg-emerald-600 dark:bg-emerald-500',
    trackColor: 'bg-emerald-100 dark:bg-emerald-950/60',
    hoverBg: 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40',
  },
  in_progress: {
    label: 'قيد الدراسة',
    nextLabel: 'انقر للتحديد كمكتملة',
    textColor: 'text-sky-700 dark:text-sky-400',
    barColor: 'bg-sky-600 dark:bg-sky-500',
    trackColor: 'bg-sky-100 dark:bg-sky-950/60',
    hoverBg: 'hover:bg-sky-50 dark:hover:bg-sky-950/40',
  },
  pending: {
    label: 'قيد الانتظار',
    nextLabel: 'انقر للبدء في دراسة المادة',
    textColor: 'text-slate-600 dark:text-slate-400',
    barColor: 'bg-slate-400 dark:bg-slate-500',
    trackColor: 'bg-slate-200 dark:bg-slate-800',
    hoverBg: 'hover:bg-slate-100 dark:hover:bg-slate-800/70',
  },
};

export const CourseStatusIndicator: React.FC<CourseStatusIndicatorProps> = ({
  status,
  progress,
  onCycleStatus,
  compact = false,
}) => {
  const config = STATUS_CONFIG[status];
  const clampedProgress = Math.max(0, Math.min(100, progress));

  const StatusIcon =
    status === 'completed'
      ? CheckCircle2
      : status === 'in_progress'
        ? Clock3
        : CircleDashed;

  const content = (
    <div className="flex flex-col gap-1.5 min-w-[132px]">
      <div className="flex items-center justify-between gap-3">
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${config.textColor}`}>
          <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">{config.label}</span>
        </span>
        <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
          {clampedProgress}%
        </span>
      </div>
      {!compact && (
        <div
          className={`w-full h-1.5 rounded-full overflow-hidden ${config.trackColor}`}
          role="progressbar"
          aria-valuenow={clampedProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`نسبة إنجاز المادة ${clampedProgress}%`}
        >
          <motion.div
            className={`h-full w-full rounded-full ${config.barColor}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: clampedProgress / 100 }}
            transition={{ duration: 0.35, ease: SETTLE_EASE }}
            style={{ transformOrigin: 'right' }}
          />
        </div>
      )}
    </div>
  );

  if (!onCycleStatus) {
    return content;
  }

  return (
    <motion.button
      type="button"
      onClick={onCycleStatus}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      title={config.nextLabel}
      aria-label={`حالة المادة: ${config.label} (${clampedProgress}%). ${config.nextLabel}`}
      className={`group text-right px-2.5 py-2 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${config.hoverBg}`}
    >
      {content}
    </motion.button>
  );
};
