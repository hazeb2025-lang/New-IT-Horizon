import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion } from 'motion/react';
import { CheckCircle2, Clock3, GitFork } from 'lucide-react';
import { Course } from '../types/course';
import { DRAW_TRANSITION, SETTLE_EASE } from '../utils/motionPresets';

interface PrerequisitesTreeProps {
  course: Course;
  allCourses: Course[];
  onSelectCourse?: (courseId: string) => void;
}

type NodeRole = 'prerequisite' | 'current' | 'dependent';

interface PrereqTreeNode {
  id: string;
  code: string;
  title: string;
  status: Course['status'] | 'missing';
  role: NodeRole;
  courseRef?: Course;
  children?: PrereqTreeNode[];
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export const PrerequisitesTree: React.FC<PrerequisitesTreeProps> = ({
  course,
  allCourses,
  onSelectCourse,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(340);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      if (el.clientWidth > 0) {
        setWidth(el.clientWidth);
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { rootData, prereqCount, completedPrereqCount, dependentCount } = useMemo(() => {
    const byCode = new Map<string, Course>();
    allCourses.forEach((c) => byCode.set(c.code.toUpperCase(), c));

    // Walk backwards to collect prerequisite chain [earliest ... direct]
    const ancestors: PrereqTreeNode[] = [];
    const visited = new Set<string>([course.code.toUpperCase()]);
    let cursorPrereqCode = course.prerequisite?.trim().toUpperCase();

    while (cursorPrereqCode && !visited.has(cursorPrereqCode)) {
      visited.add(cursorPrereqCode);
      const found = byCode.get(cursorPrereqCode);
      if (found) {
        ancestors.unshift({
          id: found.id,
          code: found.code,
          title: found.title,
          status: found.status,
          role: 'prerequisite',
          courseRef: found,
        });
        cursorPrereqCode = found.prerequisite?.trim().toUpperCase();
      } else {
        ancestors.unshift({
          id: `missing-${cursorPrereqCode}`,
          code: cursorPrereqCode,
          title: 'مقرر متطلب',
          status: 'missing',
          role: 'prerequisite',
        });
        break;
      }
    }

    // Direct dependent courses that unlock after this course
    const dependents: PrereqTreeNode[] = allCourses
      .filter(
        (c) =>
          c.prerequisite?.trim().toUpperCase() === course.code.toUpperCase() &&
          c.id !== course.id
      )
      .slice(0, 3)
      .map((dep) => ({
        id: dep.id,
        code: dep.code,
        title: dep.title,
        status: dep.status,
        role: 'dependent',
        courseRef: dep,
      }));

    const currentNode: PrereqTreeNode = {
      id: course.id,
      code: course.code,
      title: course.title,
      status: course.status,
      role: 'current',
      courseRef: course,
      children: dependents.length > 0 ? dependents : undefined,
    };

    // Nest ancestors top-down into currentNode
    let treeRoot: PrereqTreeNode = currentNode;
    for (let i = ancestors.length - 1; i >= 0; i--) {
      treeRoot = {
        ...ancestors[i],
        children: [treeRoot],
      };
    }

    const completedPrereqs = ancestors.filter((a) => a.status === 'completed').length;

    return {
      rootData: treeRoot,
      prereqCount: ancestors.length,
      completedPrereqCount: completedPrereqs,
      dependentCount: dependents.length,
    };
  }, [course, allCourses]);

  const { nodes, links, svgHeight, nodeWidth, nodeHeight } = useMemo(() => {
    const hierarchy = d3.hierarchy<PrereqTreeNode>(rootData);
    const maxDepth = hierarchy.height; // 0 if single node
    const maxBreadth = Math.max(1, dependentCount);

    const nHeight = 54;
    const levelGap = 78;
    const padTop = 34;
    const padBottom = 34;
    const computedHeight = Math.max(120, padTop + padBottom + maxDepth * levelGap + nHeight);

    const nWidth = maxBreadth >= 3 ? Math.min(110, Math.floor((width - 28) / 3)) : maxBreadth === 2 ? Math.min(145, Math.floor((width - 28) / 2)) : Math.min(220, width - 32);
    const horizMargin = Math.max(12, nWidth / 2 + 8);
    const innerW = Math.max(60, width - horizMargin * 2);
    const innerH = Math.max(1, maxDepth * levelGap);

    const treeLayout = d3.tree<PrereqTreeNode>().size([innerW, innerH]);
    const laidOut = treeLayout(hierarchy);

    const offsetX = horizMargin;
    const offsetY = padTop + nHeight / 2;

    const positionedNodes = laidOut.descendants().map((d) => ({
      ...d,
      px: d.x + offsetX,
      py: d.y + offsetY,
    }));

    const linkGenerator = d3
      .linkVertical<
        d3.HierarchyPointLink<PrereqTreeNode>,
        d3.HierarchyPointNode<PrereqTreeNode>
      >()
      .x((d) => d.x + offsetX)
      .y((d) => d.y + offsetY);

    const positionedLinks = laidOut.links().map((link, idx) => {
      // Adjust link endpoints cleanly to top/bottom edges of node cards
      const sx = link.source.x + offsetX;
      const sy = link.source.y + offsetY + nHeight / 2;
      const tx = link.target.x + offsetX;
      const ty = link.target.y + offsetY - nHeight / 2 - 4;
      const midY = (sy + ty) / 2;
      const customPath = `M${sx},${sy} C${sx},${midY} ${tx},${midY} ${tx},${ty}`;
      return {
        id: `${link.source.data.id}-${link.target.data.id}-${idx}`,
        path: customPath || linkGenerator(link) || '',
        targetRole: link.target.data.role,
      };
    });

    return {
      nodes: positionedNodes,
      links: positionedLinks,
      svgHeight: computedHeight,
      nodeWidth: nWidth,
      nodeHeight: nHeight,
    };
  }, [rootData, dependentCount, width]);

  const allPrereqsDone = prereqCount > 0 && completedPrereqCount === prereqCount;

  const statusLabel = (node: PrereqTreeNode) => {
    if (node.role === 'current') return 'المادة الحالية';
    if (node.status === 'completed') return 'مكتملة';
    if (node.status === 'in_progress') return 'قيد الدراسة';
    if (node.status === 'pending') return 'قيد الانتظار';
    return 'متطلب';
  };

  return (
    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitFork className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            شجرة المتطلبات السابقة
          </h3>
        </div>

        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {prereqCount > 0 ? `${completedPrereqCount}/${prereqCount} مكتمل` : 'تأسيسية'}
        </span>
      </div>

      {/* Status readiness summary */}
      <div className="flex items-center gap-1.5 text-xs">
        {prereqCount === 0 ? (
          <span className="text-slate-600 dark:text-slate-400">
            مادة تأسيسية لا تشترط إنجاز مواد قبلها
            {dependentCount > 0 ? `، وتفتح ${dependentCount} مواد لاحقة.` : '.'}
          </span>
        ) : allPrereqsDone ? (
          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>جميع المتطلبات السابقة مكتملة — جاهز لدراسة المادة</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
            <Clock3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              يتطلب إتمام {prereqCount - completedPrereqCount} من أصل {prereqCount} متطلب سابق قبل البدء
            </span>
          </span>
        )}
      </div>

      {/* D3 Tree Container */}
      <div
        ref={containerRef}
        dir="ltr"
        className="w-full rounded-lg bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <svg
          width={width}
          height={svgHeight}
          viewBox={`0 0 ${width} ${svgHeight}`}
          role="img"
          aria-label={`شجرة المتطلبات السابقة لمادة ${course.title}`}
          className="block w-full"
        >
          <defs>
            <marker
              id="prereq-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" className="fill-slate-400 dark:fill-slate-500" />
            </marker>
            <marker
              id="prereq-arrow-active"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" className="fill-sky-600 dark:fill-sky-400" />
            </marker>
          </defs>

          {/* Dependency Links */}
          {links.map((link, linkIdx) => {
            const isIntoCurrent = link.targetRole === 'current';
            return (
              <motion.path
                key={`${course.id}-${link.id}`}
                d={link.path}
                fill="none"
                strokeWidth={isIntoCurrent ? 2 : 1.5}
                markerEnd={isIntoCurrent ? 'url(#prereq-arrow-active)' : 'url(#prereq-arrow)'}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ ...DRAW_TRANSITION, delay: linkIdx * 0.05 }}
                className={
                  isIntoCurrent
                    ? 'stroke-sky-600 dark:stroke-sky-400'
                    : 'stroke-slate-300 dark:stroke-slate-700'
                }
              />
            );
          })}

          {/* Course Nodes */}
          {nodes.map((node, nodeIdx) => {
            const item = node.data;
            const isCurrent = item.role === 'current';
            const isClickable = Boolean(item.courseRef && !isCurrent && onSelectCourse);

            const rectFill = isCurrent
              ? 'fill-sky-50 dark:fill-sky-950/70'
              : item.status === 'completed'
                ? 'fill-emerald-50/80 dark:fill-emerald-950/40'
                : 'fill-white dark:fill-slate-900';

            const rectStroke = isCurrent
              ? 'stroke-sky-600 dark:stroke-sky-400'
              : item.status === 'completed'
                ? 'stroke-emerald-500 dark:stroke-emerald-500'
                : item.status === 'in_progress'
                  ? 'stroke-amber-500 dark:stroke-amber-400'
                  : 'stroke-slate-300 dark:stroke-slate-700';

            const codeFill = isCurrent
              ? 'fill-sky-700 dark:fill-sky-300'
              : item.status === 'completed'
                ? 'fill-emerald-700 dark:fill-emerald-400'
                : 'fill-slate-800 dark:fill-slate-200';

            const badgeFill = isCurrent
              ? 'fill-sky-600 dark:fill-sky-400'
              : item.status === 'completed'
                ? 'fill-emerald-700 dark:fill-emerald-400'
                : item.status === 'in_progress'
                  ? 'fill-amber-700 dark:fill-amber-400'
                  : 'fill-slate-500 dark:fill-slate-400';

            const maxTitleChars = nodeWidth < 130 ? 13 : nodeWidth < 170 ? 18 : 26;

            return (
              <motion.g
                key={`${course.id}-${item.id}`}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22, delay: nodeIdx * 0.04, ease: SETTLE_EASE }}
                transform={`translate(${node.px - nodeWidth / 2}, ${node.py - nodeHeight / 2})`}
                className={isClickable ? 'cursor-pointer group' : ''}
                role={isClickable ? 'button' : undefined}
                tabIndex={isClickable ? 0 : undefined}
                aria-label={
                  isClickable
                    ? `عرض تفاصيل المتطلب ${item.code}: ${item.title}`
                    : `${item.code}: ${item.title}`
                }
                onClick={() => {
                  if (isClickable && item.courseRef) {
                    onSelectCourse?.(item.courseRef.id);
                  }
                }}
                onKeyDown={(e) => {
                  if (isClickable && item.courseRef && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectCourse?.(item.courseRef.id);
                  }
                }}
              >
                <title>{`${item.code} — ${item.title} (${statusLabel(item)})`}</title>
                <rect
                  width={nodeWidth}
                  height={nodeHeight}
                  rx={8}
                  strokeWidth={isCurrent ? 2 : 1.25}
                  strokeDasharray={!isCurrent && item.status === 'pending' ? '4 3' : undefined}
                  className={`${rectFill} ${rectStroke} transition-colors`}
                />
                {/* Top row: Code (left) & Status (right) */}
                <text
                  x={10}
                  y={19}
                  textAnchor="start"
                  className={`font-mono text-[11px] font-semibold ${codeFill}`}
                >
                  {item.code}
                </text>
                {nodeWidth >= 130 && (
                  <text
                    x={nodeWidth - 10}
                    y={19}
                    textAnchor="end"
                    className={`text-[10px] font-medium ${badgeFill}`}
                  >
                    {statusLabel(item)}
                  </text>
                )}
                {/* Bottom row: Arabic Course Title */}
                <text
                  x={nodeWidth / 2}
                  y={39}
                  textAnchor="middle"
                  direction="rtl"
                  className="fill-slate-700 dark:fill-slate-200 text-[11px] font-medium"
                >
                  {truncateText(item.title, maxTitleChars)}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>

      {/* Quiet Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span>انقر على أي مادة في الشجرة لعرض تفاصيلها</span>
        <span aria-hidden="true">·</span>
        <span>الاتجاه من الأعلى (المتطلب) للأسفل</span>
      </div>
    </div>
  );
};
