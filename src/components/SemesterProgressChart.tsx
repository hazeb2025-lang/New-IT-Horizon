import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { TrendingUp } from 'lucide-react';
import { AcademicYear } from '../types/course';

export interface SemesterChartDatum {
  key: string;
  termNumber: number;
  label: string;
  year: AcademicYear;
  semester: 1 | 2;
  creditCompletionPct: number;
  weightedProgressPct: number;
  cumulativeCompletionPct: number;
  completedCredits: number;
  totalCredits: number;
  gpa: number | null;
}

interface SemesterProgressChartProps {
  data: SemesterChartDatum[];
  onSelectTerm?: (year: AcademicYear, semester: 1 | 2) => void;
}

export const SemesterProgressChart: React.FC<SemesterProgressChartProps> = ({
  data,
  onSelectTerm,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(720);
  const [chartMode, setChartMode] = useState<'per_term' | 'cumulative'>('per_term');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const nextWidth = el.clientWidth;
      if (nextWidth > 0) {
        setWidth(nextWidth);
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const height = 270;
  const margin = { top: 20, right: 24, bottom: 38, left: 44 };
  const innerWidth = Math.max(200, width - margin.left - margin.right);
  const innerHeight = height - margin.top - margin.bottom;

  const {
    xScale,
    yScale,
    primaryPath,
    primaryAreaPath,
    secondaryPath,
    points,
  } = useMemo(() => {
    const x = d3
      .scalePoint<string>()
      .domain(data.map((d) => d.key))
      .range([0, innerWidth])
      .padding(0.35);

    const y = d3.scaleLinear().domain([0, 100]).range([innerHeight, 0]);

    const getPrimaryVal = (d: SemesterChartDatum) =>
      chartMode === 'cumulative' ? d.cumulativeCompletionPct : d.weightedProgressPct;

    const getSecondaryVal = (d: SemesterChartDatum) => d.creditCompletionPct;

    const lineGen = d3
      .line<SemesterChartDatum>()
      .x((d) => x(d.key) ?? 0)
      .y((d) => y(getPrimaryVal(d)))
      .curve(d3.curveMonotoneX);

    const areaGen = d3
      .area<SemesterChartDatum>()
      .x((d) => x(d.key) ?? 0)
      .y0(innerHeight)
      .y1((d) => y(getPrimaryVal(d)))
      .curve(d3.curveMonotoneX);

    const secondaryLineGen = d3
      .line<SemesterChartDatum>()
      .x((d) => x(d.key) ?? 0)
      .y((d) => y(getSecondaryVal(d)))
      .curve(d3.curveMonotoneX);

    const pts = data.map((d, index) => ({
      index,
      datum: d,
      cx: x(d.key) ?? 0,
      cyPrimary: y(getPrimaryVal(d)),
      cySecondary: y(getSecondaryVal(d)),
      primaryVal: getPrimaryVal(d),
      secondaryVal: getSecondaryVal(d),
    }));

    return {
      xScale: x,
      yScale: y,
      primaryPath: lineGen(data) || '',
      primaryAreaPath: areaGen(data) || '',
      secondaryPath: secondaryLineGen(data) || '',
      points: pts,
    };
  }, [data, innerWidth, innerHeight, chartMode]);

  const yTicks = [0, 25, 50, 75, 100];
  const activePoint = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
      {/* Header & Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              منحنى معدل الإنجاز عبر الفصول الدراسية
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              تتبع مسار تطور إنجازك الأكاديمي من الفصل الأول حتى التخرج
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="نمط المخطط البياني"
          className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => setChartMode('per_term')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              chartMode === 'per_term'
                ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            إنجاز كل فصل
          </button>
          <button
            type="button"
            onClick={() => setChartMode('cumulative')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              chartMode === 'cumulative'
                ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            التقدم التراكمي
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <span className="w-4 h-0.5 bg-sky-600 dark:bg-sky-400 inline-block rounded-full" />
          <span>
            {chartMode === 'cumulative'
              ? 'نسبة إتمام الخطة التراكمية (%)'
              : 'التقدم الفعلي الموزون (%)'}
          </span>
        </div>
        {chartMode === 'per_term' && (
          <div className="flex items-center gap-2">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-emerald-600 dark:border-emerald-400 inline-block" />
            <span>الساعات المكتملة بالكامل (%)</span>
          </div>
        )}
      </div>

      {/* D3 Chart Canvas */}
      <div ref={containerRef} dir="ltr" className="relative w-full select-none">
        {data.length === 0 ? (
          <div className="h-[240px] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            لا توجد بيانات فصول دراسية للعرض.
          </div>
        ) : (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="مخطط خطي يوضح معدل إنجاز الطالب عبر الفصول الدراسية"
            className="overflow-visible block"
          >
            <defs>
              <linearGradient id="semesterAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DF8024" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#DF8024" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            <g transform={`translate(${margin.left}, ${margin.top})`}>
              {/* Horizontal Grid Lines & Y-Axis Labels */}
              {yTicks.map((tick) => {
                const yPos = yScale(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={0}
                      x2={innerWidth}
                      y1={yPos}
                      y2={yPos}
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeDasharray={tick === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={-10}
                      y={yPos}
                      dy="0.32em"
                      textAnchor="end"
                      className="fill-slate-500 dark:fill-slate-400 font-mono text-[11px]"
                    >
                      {tick}%
                    </text>
                  </g>
                );
              })}

              {/* X-Axis Labels */}
              {data.map((d) => {
                const xPos = xScale(d.key) ?? 0;
                return (
                  <text
                    key={d.key}
                    x={xPos}
                    y={innerHeight + 22}
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-400 text-[11px] font-medium"
                  >
                    {width < 520 ? `ف${d.termNumber}` : d.label}
                  </text>
                );
              })}

              {/* Vertical Hover Crosshair */}
              {activePoint && (
                <line
                  x1={activePoint.cx}
                  x2={activePoint.cx}
                  y1={0}
                  y2={innerHeight}
                  className="stroke-slate-300 dark:stroke-slate-700"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              )}

              {/* Area Fill */}
              <path d={primaryAreaPath} fill="url(#semesterAreaGrad)" />

              {/* Secondary Dashed Line (Credit Completion %) */}
              {chartMode === 'per_term' && (
                <path
                  d={secondaryPath}
                  fill="none"
                  className="stroke-emerald-600 dark:stroke-emerald-400"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                />
              )}

              {/* Primary Solid Line */}
              <path
                d={primaryPath}
                fill="none"
                className="stroke-sky-600 dark:stroke-sky-400"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Data Points */}
              {points.map((pt) => {
                const isActive = hoveredIndex === pt.index;
                return (
                  <g key={pt.datum.key}>
                    {chartMode === 'per_term' && (
                      <circle
                        cx={pt.cx}
                        cy={pt.cySecondary}
                        r={isActive ? 5 : 3.5}
                        className="fill-white dark:fill-slate-900 stroke-emerald-600 dark:stroke-emerald-400 transition-all duration-150"
                        strokeWidth={2}
                      />
                    )}
                    <circle
                      cx={pt.cx}
                      cy={pt.cyPrimary}
                      r={isActive ? 6 : 4.5}
                      className="fill-white dark:fill-slate-900 stroke-sky-600 dark:stroke-sky-400 transition-all duration-150"
                      strokeWidth={2.5}
                    />
                    {/* Invisible wider hit target for hover & click */}
                    <circle
                      cx={pt.cx}
                      cy={pt.cyPrimary}
                      r={18}
                      fill="transparent"
                      className={onSelectTerm ? 'cursor-pointer' : 'cursor-default'}
                      tabIndex={0}
                      role="button"
                      aria-label={`${pt.datum.label}: ${pt.primaryVal}%`}
                      onMouseEnter={() => setHoveredIndex(pt.index)}
                      onMouseLeave={() => setHoveredIndex(null)}
                      onFocus={() => setHoveredIndex(pt.index)}
                      onBlur={() => setHoveredIndex(null)}
                      onClick={() =>
                        onSelectTerm?.(pt.datum.year, pt.datum.semester)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectTerm?.(pt.datum.year, pt.datum.semester);
                        }
                      }}
                    />
                  </g>
                );
              })}
            </g>
          </svg>
        )}

        {/* Interactive Tooltip */}
        {activePoint && (
          <div
            dir="rtl"
            style={{
              left: `${Math.min(
                Math.max(margin.left + activePoint.cx, 95),
                width - 95
              )}px`,
              top: `${Math.max(margin.top + activePoint.cyPrimary - 12, 8)}px`,
            }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-20 bg-slate-900 dark:bg-slate-800 text-white rounded-lg px-3 py-2 text-xs shadow-lg border border-slate-700 whitespace-nowrap space-y-0.5"
          >
            <div className="font-bold text-slate-100">
              {activePoint.datum.label} (السنة {activePoint.datum.year})
            </div>
            <div className="flex items-center justify-between gap-4 text-slate-300">
              <span>
                {chartMode === 'cumulative' ? 'الإنجاز التراكمي:' : 'التقدم الفعلي:'}
              </span>
              <span className="font-mono font-semibold text-sky-300 tabular-nums">
                {activePoint.primaryVal}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 text-slate-300">
              <span>الساعات المكتملة:</span>
              <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                {activePoint.datum.completedCredits}/{activePoint.datum.totalCredits} س (
                {activePoint.datum.creditCompletionPct}%)
              </span>
            </div>
            {activePoint.datum.gpa !== null && (
              <div className="flex items-center justify-between gap-4 text-slate-300">
                <span>المعدل الفصلي:</span>
                <span className="font-mono font-semibold text-amber-300 tabular-nums">
                  {activePoint.datum.gpa.toFixed(2)} / 4.00
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
