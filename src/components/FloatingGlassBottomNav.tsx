import React, { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { ActiveTab } from '../types/course';
import { FAST_TRANSITION } from '../utils/motionPresets';

export interface BottomNavItem {
  id: ActiveTab;
  label: string;
  icon: LucideIcon;
}

interface FloatingGlassBottomNavProps {
  items: readonly BottomNavItem[];
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isDark?: boolean;
}

const BAR_HEIGHT = 62;
const CORNER_RADIUS = 27;
const NOTCH_DEPTH = 21;

const NOTCH_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.9,
};

function buildNotchedCapsulePath(width: number, height: number, notchX: number): string {
  if (width <= 0 || height <= 0) return '';

  const R = Math.min(CORNER_RADIUS, height / 2, width / 4);
  const halfSpan = Math.min(34, Math.max(24, width / 10));
  const notchStart = Math.max(0, notchX - halfSpan);
  const notchEnd = Math.min(width, notchX + halfSpan);

  const capY = (x: number): number => {
    if (x < R) {
      const dx = R - x;
      return R - Math.sqrt(Math.max(0, R * R - dx * dx));
    }
    if (x > width - R) {
      const dx = x - (width - R);
      return R - Math.sqrt(Math.max(0, R * R - dx * dx));
    }
    return 0;
  };

  const dipAt = (x: number): number => {
    const dist = Math.abs(x - notchX);
    if (dist >= halfSpan) return 0;
    const t = dist / halfSpan;
    const base = 0.5 * (1 + Math.cos(Math.PI * t));
    const edgeFade = Math.min(1, Math.min(x, width - x) / 8);
    return NOTCH_DEPTH * Math.pow(base, 0.85) * edgeFade;
  };

  const topPoints: Array<[number, number]> = [];
  const pushPoint = (x: number) => {
    const clampedX = Math.max(0, Math.min(width, x));
    const y = Math.min(height - 16, capY(clampedX) + dipAt(clampedX));
    const prev = topPoints[topPoints.length - 1];
    if (prev && Math.abs(prev[0] - clampedX) < 0.2 && Math.abs(prev[1] - y) < 0.2) {
      return;
    }
    topPoints.push([Number(clampedX.toFixed(2)), Number(y.toFixed(2))]);
  };

  // Left top corner arc (from x = 0 to x = R)
  const capSteps = 14;
  for (let i = 0; i <= capSteps; i++) {
    const theta = Math.PI - (i / capSteps) * (Math.PI / 2);
    const x = R + R * Math.cos(theta);
    if (x >= notchStart && x <= notchEnd && i > 0) {
      const prevTheta = Math.PI - ((i - 1) / capSteps) * (Math.PI / 2);
      const prevX = R + R * Math.cos(prevTheta);
      pushPoint((prevX + x) / 2);
    }
    pushPoint(x);
  }

  // Flat top + curved notch span between R and W - R
  const flatStart = R;
  const flatEnd = width - R;
  if (notchStart > flatStart) {
    pushPoint(Math.min(flatEnd, notchStart));
  }

  const curveStart = Math.max(flatStart, notchStart);
  const curveEnd = Math.min(flatEnd, notchEnd);
  if (curveEnd > curveStart) {
    for (let x = curveStart; x < curveEnd; x += 2) {
      pushPoint(x);
    }
    pushPoint(curveEnd);
  }

  if (notchEnd < flatEnd) {
    pushPoint(flatEnd);
  }

  // Right top corner arc (from x = W - R to x = W)
  for (let i = 1; i <= capSteps; i++) {
    const theta = Math.PI / 2 - (i / capSteps) * (Math.PI / 2);
    const x = width - R + R * Math.cos(theta);
    if (x >= notchStart && x <= notchEnd) {
      const prevTheta = Math.PI / 2 - ((i - 1) / capSteps) * (Math.PI / 2);
      const prevX = width - R + R * Math.cos(prevTheta);
      pushPoint((prevX + x) / 2);
    }
    pushPoint(x);
  }

  const cmds: string[] = [`M 0 ${(height - R).toFixed(2)}`, `L 0 ${R.toFixed(2)}`];
  for (let i = 1; i < topPoints.length; i++) {
    cmds.push(`L ${topPoints[i][0]} ${topPoints[i][1]}`);
  }
  cmds.push(`L ${width.toFixed(2)} ${(height - R).toFixed(2)}`);
  cmds.push(`A ${R.toFixed(2)} ${R.toFixed(2)} 0 0 1 ${(width - R).toFixed(2)} ${height.toFixed(2)}`);
  cmds.push(`L ${R.toFixed(2)} ${height.toFixed(2)}`);
  cmds.push(`A ${R.toFixed(2)} ${R.toFixed(2)} 0 0 1 0 ${(height - R).toFixed(2)}`);
  cmds.push('Z');

  return cmds.join(' ');
}

export const FloatingGlassBottomNav: React.FC<FloatingGlassBottomNavProps> = ({
  items,
  activeTab,
  onSelectTab,
  isDark = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `bottom-nav-clip-${uid}`;
  const rimGradId = `bottom-nav-rim-${uid}`;

  const barRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const clipPathRef = useRef<SVGPathElement>(null);
  const rimPathRef = useRef<SVGPathElement>(null);
  const hasMeasuredRef = useRef(false);

  const [barWidth, setBarWidth] = useState(0);
  const [targetNotchX, setTargetNotchX] = useState(0);

  const prefersReducedMotion = useReducedMotion();
  const animatedNotchX = useMotionValue(0);

  const updatePathAttributes = useCallback(
    (xValue: number, widthValue: number) => {
      if (widthValue <= 0) return;
      const d = buildNotchedCapsulePath(widthValue, BAR_HEIGHT, xValue);
      if (clipPathRef.current) {
        clipPathRef.current.setAttribute('d', d);
      }
      if (rimPathRef.current) {
        rimPathRef.current.setAttribute('d', d);
      }
    },
    []
  );

  const measureGeometry = useCallback(() => {
    const barEl = barRef.current;
    const activeBtn = buttonRefs.current[activeTab];
    if (!barEl) return;

    const nextWidth = barEl.clientWidth;
    if (nextWidth <= 0) return;

    let nextCenterX = nextWidth / 2;
    if (activeBtn) {
      nextCenterX = activeBtn.offsetLeft + activeBtn.offsetWidth / 2;
    }

    setBarWidth(nextWidth);
    setTargetNotchX(nextCenterX);

    if (!hasMeasuredRef.current) {
      hasMeasuredRef.current = true;
      animatedNotchX.jump(nextCenterX);
      updatePathAttributes(nextCenterX, nextWidth);
    }
  }, [activeTab, animatedNotchX, updatePathAttributes]);

  useLayoutEffect(() => {
    measureGeometry();
    const barEl = barRef.current;
    if (!barEl || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      const nextWidth = barEl.clientWidth;
      const activeBtn = buttonRefs.current[activeTab];
      if (nextWidth <= 0) return;
      const nextCenterX = activeBtn
        ? activeBtn.offsetLeft + activeBtn.offsetWidth / 2
        : nextWidth / 2;
      setBarWidth(nextWidth);
      setTargetNotchX(nextCenterX);
      animatedNotchX.jump(nextCenterX);
      updatePathAttributes(nextCenterX, nextWidth);
    });

    observer.observe(barEl);
    return () => observer.disconnect();
  }, [activeTab, animatedNotchX, measureGeometry, updatePathAttributes]);

  useLayoutEffect(() => {
    if (barWidth <= 0) return;
    if (prefersReducedMotion) {
      animatedNotchX.jump(targetNotchX);
      updatePathAttributes(targetNotchX, barWidth);
      return;
    }
    const controls = animate(animatedNotchX, targetNotchX, NOTCH_SPRING);
    return () => controls.stop();
  }, [animatedNotchX, barWidth, prefersReducedMotion, targetNotchX, updatePathAttributes]);

  useMotionValueEvent(animatedNotchX, 'change', (latest) => {
    updatePathAttributes(latest, barWidth);
  });

  const activeItem = items.find((item) => item.id === activeTab) ?? items[0];
  const ActiveIcon = activeItem.icon;

  return (
    <nav
      aria-label="شريط التنقل السفلي"
      className="md:hidden fixed bottom-2.5 inset-x-2.5 z-30 pointer-events-none"
    >
      <div
        ref={barRef}
        className="relative mx-auto max-w-lg h-[62px] pointer-events-auto select-none"
      >
        {/* Hidden SVG ClipPath definition (pixel-synced with bar width & active notch X) */}
        <svg
          className="absolute w-0 h-0 pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
              <path ref={clipPathRef} d="" />
            </clipPath>
          </defs>
        </svg>

        {/* Drop-shadow wrapper around the clipped frosted glass body */}
        <div
          className={`absolute inset-0 transition-opacity duration-150 ${
            barWidth > 0 ? 'opacity-100' : 'opacity-0'
          } drop-shadow-[0_12px_26px_rgba(7,22,21,0.18)] dark:drop-shadow-[0_14px_32px_rgba(0,0,0,0.6)]`}
        >
          <div
            style={
              barWidth > 0
                ? {
                    clipPath: `url(#${clipId})`,
                    WebkitClipPath: `url(#${clipId})`,
                  }
                : undefined
            }
            className="w-full h-full backdrop-blur-xl backdrop-saturate-150 bg-white/80 dark:bg-[#101e1c]/78"
          >
            {/* Subtle specular inner glass depth */}
            <div className="w-full h-full bg-gradient-to-b from-white/55 via-white/10 to-slate-200/25 dark:from-white/14 dark:via-white/[0.03] dark:to-black/30" />
          </div>
        </div>

        {/* Fallback glass pill before first ResizeObserver pass */}
        {barWidth === 0 && (
          <div className="absolute inset-0 rounded-[27px] backdrop-blur-xl bg-white/82 dark:bg-[#101e1c]/80 border border-white/70 dark:border-white/20 shadow-lg" />
        )}

        {/* Luminous Specular Rim Stroke following the exact notched silhouette */}
        {barWidth > 0 && (
          <svg
            viewBox={`0 0 ${barWidth} ${BAR_HEIGHT}`}
            className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={rimGradId} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={isDark ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.95)'}
                />
                <stop
                  offset="52%"
                  stopColor={isDark ? 'rgba(166,230,220,0.22)' : 'rgba(166,230,220,0.48)'}
                />
                <stop
                  offset="100%"
                  stopColor={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,121,107,0.24)'}
                />
              </linearGradient>
            </defs>
            <path
              ref={rimPathRef}
              d=""
              fill="none"
              stroke={`url(#${rimGradId})`}
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Floating Circular Emerald-Teal Active Orb seated in the curved cradle */}
        {barWidth > 0 && (
          <motion.div
            style={{ x: animatedNotchX }}
            aria-hidden="true"
            className="pointer-events-none absolute -top-[21px] left-0 -ml-[22px] w-[44px] h-[44px] z-20"
          >
            <div className="relative w-full h-full rounded-full flex items-center justify-center bg-gradient-to-b from-[#169686] via-[#00796b] to-[#024c44] dark:from-[#167d70] dark:via-[#0d5a51] dark:to-[#063832] border border-white/55 dark:border-white/30 shadow-[0_10px_20px_rgba(0,100,88,0.42),inset_0_1px_1px_rgba(255,255,255,0.5)] dark:shadow-[0_10px_22px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)]">
              <div className="pointer-events-none absolute inset-[2px] rounded-full bg-gradient-to-b from-white/25 via-transparent to-transparent" />
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={activeItem.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.72 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.72 }}
                  transition={FAST_TRANSITION}
                  className="relative z-10 flex items-center justify-center text-white"
                >
                  <ActiveIcon className="w-[19px] h-[19px]" strokeWidth={2.1} />
                </motion.span>
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* Interactive Tab Buttons */}
        <div
          role="tablist"
          aria-label="أقسام التطبيق على الجوال"
          className="relative z-10 grid grid-cols-6 h-full px-3 items-stretch"
        >
          {items.map((item) => {
            const Icon = item.icon;
            const isSelected = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  buttonRefs.current[item.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectTab(item.id)}
                className="group relative min-h-[44px] px-0.5 pt-2 pb-2 flex flex-col items-center justify-end gap-1 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <span
                  aria-hidden="true"
                  className={`transition-all duration-200 flex items-center justify-center ${
                    isSelected
                      ? 'opacity-0 -translate-y-3 scale-75'
                      : 'opacity-100 translate-y-0 scale-100 text-slate-600 dark:text-white/85 group-hover:text-slate-900 dark:group-hover:text-white'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={1.85} />
                </span>
                <span
                  className={`text-[9.5px] sm:text-[10.5px] leading-none whitespace-nowrap transition-colors duration-200 ${
                    isSelected
                      ? 'text-[#006458] dark:text-sky-200 font-bold'
                      : 'text-slate-600 dark:text-white/80 font-medium group-hover:text-slate-900 dark:group-hover:text-white'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
