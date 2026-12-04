import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock3,
  LayoutGrid,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { INITIAL_IT_COURSES } from './data/itCourses';
import { INITIAL_WEEKLY_SCHEDULE } from './data/initialSchedule';
import { INITIAL_EXAMS_SCHEDULE } from './data/initialExams';
import {
  AcademicYear,
  ActiveTab,
  Course,
  CourseImageAttachment,
  CourseImageMimeType,
  CoursePdfAttachment,
  CourseStatus,
  ExamScheduleItem,
  WeeklyScheduleItem,
} from './types/course';
import { AuthSession } from './types/auth';
import { CourseListItem } from './components/CourseListItem';
import { CourseDetailPanel } from './components/CourseDetailPanel';
import { AddCourseModal } from './components/AddCourseModal';
import { ProgressAnalyticsView } from './components/ProgressAnalyticsView';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { WeeklyScheduleView } from './components/WeeklyScheduleView';
import { ExamsScheduleView } from './components/ExamsScheduleView';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { LoginScreen } from './components/LoginScreen';
import { SupervisorStudentsModal } from './components/SupervisorStudentsModal';
import { SideNavDrawer } from './components/SideNavDrawer';
import { AcademicBannerArt } from './components/AcademicBannerArt';
import { FloatingGlassBottomNav } from './components/FloatingGlassBottomNav';
import {
  FAST_TRANSITION,
  MODAL_TRANSITION,
  SETTLE_EASE,
  TAB_SPRING,
} from './utils/motionPresets';

const THEME_KEY = 'it_university_theme_v2';

export default function App() {
  const [courses, setCourses] = useState<Course[]>(INITIAL_IT_COURSES);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('all');
  const [selectedYear, setSelectedYear] = useState<AcademicYear | 'all'>('all');
  const [selectedSemester, setSelectedSemester] = useState<1 | 2 | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<CourseStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(
    INITIAL_IT_COURSES[5]?.id || null
  );
  const [isMobileDetailOpen, setIsMobileDetailOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [transferNotice, setTransferNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [lastDeleted, setLastDeleted] = useState<{
    course: Course;
    index: number;
  } | null>(null);
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklyScheduleItem[]>(
    INITIAL_WEEKLY_SCHEDULE
  );
  const [lastDeletedSlot, setLastDeletedSlot] = useState<{
    item: WeeklyScheduleItem;
    index: number;
  } | null>(null);
  const [examSchedule, setExamSchedule] = useState<ExamScheduleItem[]>(
    INITIAL_EXAMS_SCHEDULE
  );
  const [lastDeletedExam, setLastDeletedExam] = useState<{
    item: ExamScheduleItem;
    index: number;
  } | null>(null);
  const [previewPdf, setPreviewPdf] = useState<{
    attachment: CoursePdfAttachment;
    courseTitle: string;
  } | null>(null);
  const [previewImage, setPreviewImage] = useState<{
    attachment: CourseImageAttachment;
    courseTitle: string;
  } | null>(null);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [isStudentsModalOpen, setIsStudentsModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const notesSaveTimersRef = useRef<Record<string, number>>({});
  const isSupervisor = authSession?.user.role === 'supervisor';
  const isStudent = authSession?.user.role === 'student';

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // Clear pending debounce timers on unmount or logout
  useEffect(() => {
    return () => {
      Object.values(notesSaveTimersRef.current).forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      notesSaveTimersRef.current = {};
    };
  }, [authSession?.token]);

  // Load shared portal data + per-student progress/notes on authentication
  useEffect(() => {
    if (!authSession) return;
    let active = true;

    fetch('/api/portal', {
      headers: {
        Authorization: `Bearer ${authSession.token}`,
        'X-Requested-With': 'XMLHttpRequest',
      },
    })
      .then(async (res) => {
        if (res.status === 401) {
          if (active) setAuthSession(null);
          return null;
        }
        if (!res.ok) {
          throw new Error('تعذر تحميل بيانات البوابة من الخادم.');
        }
        return (await res.json()) as {
          courses?: Course[];
          weeklySchedule?: WeeklyScheduleItem[];
          examSchedule?: ExamScheduleItem[];
        };
      })
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.courses)) {
          setCourses(data.courses);
          setSelectedCourseId((prev) =>
            prev && data.courses!.some((c) => c.id === prev)
              ? prev
              : data.courses![0]?.id || null
          );
        }
        if (Array.isArray(data.weeklySchedule)) {
          setWeeklySchedule(data.weeklySchedule);
        }
        if (Array.isArray(data.examSchedule)) {
          setExamSchedule(data.examSchedule);
        }
      })
      .catch((err) => {
        if (!active) return;
        setTransferNotice({
          type: 'error',
          message: err instanceof Error ? err.message : 'تعذر تحميل بيانات البوابة.',
        });
      });

    return () => {
      active = false;
    };
  }, [authSession]);

  const handleLogout = useCallback(() => {
    setAuthSession(null);
    setIsDrawerOpen(false);
    setIsMobileDetailOpen(false);
    setIsStudentsModalOpen(false);
    setIsAddModalOpen(false);
    setPreviewPdf(null);
    setPreviewImage(null);
    setTransferNotice(null);
    setLastDeleted(null);
    setLastDeletedSlot(null);
    setLastDeletedExam(null);
  }, []);

  const refreshPortalData = useCallback(
    async (token: string) => {
      const res = await fetch('/api/portal', {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as {
        courses?: Course[];
        weeklySchedule?: WeeklyScheduleItem[];
        examSchedule?: ExamScheduleItem[];
      } | null;
      if (!data) return;
      if (Array.isArray(data.courses)) setCourses(data.courses);
      if (Array.isArray(data.weeklySchedule)) setWeeklySchedule(data.weeklySchedule);
      if (Array.isArray(data.examSchedule)) setExamSchedule(data.examSchedule);
    },
    [handleLogout]
  );

  const authorizedFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      if (!authSession?.token) {
        handleLogout();
        throw new Error('يرجى تسجيل الدخول أولاً.');
      }
      const headers = new Headers(init?.headers);
      headers.set('Authorization', `Bearer ${authSession.token}`);
      headers.set('X-Requested-With', 'XMLHttpRequest');
      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        handleLogout();
        throw new Error('انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.');
      }
      return res;
    },
    [authSession, handleLogout]
  );

  // Lock background scroll & handle Escape key when full-screen mobile modal is open
  useEffect(() => {
    if (!isMobileDetailOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileDetailOpen(false);
      }
    };

    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsMobileDetailOpen(false);
      }
    };

    const prevOverflow = document.body.style.overflow;
    if (window.innerWidth < 1024) {
      document.body.style.overflow = 'hidden';
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [isMobileDetailOpen]);

  // Derived counts for tabs & summary KPI strip
  const stats = useMemo(() => {
    const totalCourses = courses.length;
    const theoreticalCount = courses.filter((c) => c.category === 'theoretical').length;
    const practicalCount = courses.filter((c) => c.category === 'practical').length;

    const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
    const completedCredits = courses
      .filter((c) => c.status === 'completed')
      .reduce((sum, c) => sum + c.credits, 0);

    const completedCount = courses.filter((c) => c.status === 'completed').length;
    const inProgressCount = courses.filter((c) => c.status === 'in_progress').length;
    const pendingCount = courses.filter((c) => c.status === 'pending').length;

    const overallPct =
      totalCredits > 0 ? Math.round((completedCredits / totalCredits) * 100) : 0;

    return {
      totalCourses,
      theoreticalCount,
      practicalCount,
      totalCredits,
      completedCredits,
      completedCount,
      inProgressCount,
      pendingCount,
      overallPct,
    };
  }, [courses]);

  // Filtered course list
  const filteredCourses = useMemo(() => {
    return courses.filter((course) => {
      if (activeTab === 'theoretical' && course.category !== 'theoretical') return false;
      if (activeTab === 'practical' && course.category !== 'practical') return false;
      if (selectedYear !== 'all' && course.year !== selectedYear) return false;
      if (selectedSemester !== 'all' && course.semester !== selectedSemester) return false;
      if (selectedStatus !== 'all' && course.status !== selectedStatus) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matches =
          course.title.toLowerCase().includes(q) ||
          course.englishTitle.toLowerCase().includes(q) ||
          course.code.toLowerCase().includes(q) ||
          (course.roomNumber && course.roomNumber.toLowerCase().includes(q)) ||
          (course.labLocation && course.labLocation.toLowerCase().includes(q)) ||
          (course.tools && course.tools.some((t) => t.toLowerCase().includes(q)));
        if (!matches) return false;
      }

      return true;
    });
  }, [courses, activeTab, selectedYear, selectedSemester, selectedStatus, searchQuery]);

  // Group filtered courses by Academic Year
  const groupedByYear = useMemo(() => {
    const groups: { year: AcademicYear; items: Course[] }[] = [];
    ([1, 2, 3, 4] as AcademicYear[]).forEach((yr) => {
      const items = filteredCourses.filter((c) => c.year === yr);
      if (items.length > 0) {
        groups.push({ year: yr, items });
      }
    });
    return groups;
  }, [filteredCourses]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  const persistStudentProgress = useCallback(
    async (
      courseId: string,
      payload: {
        status?: CourseStatus;
        progress?: number;
        completedSyllabusIds?: string[];
        gradePoints?: number | null;
        notes?: string;
      }
    ) => {
      if (!isStudent || !authSession?.token) return;
      try {
        const res = await authorizedFetch(
          `/api/student/progress/${encodeURIComponent(courseId)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          }
        );
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          await refreshPortalData(authSession.token);
          throw new Error(data.error || 'تعذر حفظ التقدم على الخادم.');
        }
      } catch (err) {
        setTransferNotice({
          type: 'error',
          message: err instanceof Error ? err.message : 'تعذر حفظ التغييرات.',
        });
      }
    },
    [authSession?.token, authorizedFetch, isStudent, refreshPortalData]
  );

  // Student-only progress & notes handlers
  const handleCycleStatus = (courseId: string) => {
    if (!isStudent) return;
    const target = courses.find((c) => c.id === courseId);
    if (!target) return;

    let nextStatus: CourseStatus;
    let nextProgress: number;
    if (target.status === 'pending') {
      nextStatus = 'in_progress';
      nextProgress = target.progress > 0 && target.progress < 100 ? target.progress : 35;
    } else if (target.status === 'in_progress') {
      nextStatus = 'completed';
      nextProgress = 100;
    } else {
      nextStatus = 'pending';
      nextProgress = 0;
    }

    const nextSyllabus =
      nextStatus === 'completed'
        ? target.syllabus.map((s) => ({ ...s, completed: true }))
        : nextStatus === 'pending'
          ? target.syllabus.map((s) => ({ ...s, completed: false }))
          : target.syllabus;

    setCourses((prev) =>
      prev.map((c) =>
        c.id === courseId
          ? { ...c, status: nextStatus, progress: nextProgress, syllabus: nextSyllabus }
          : c
      )
    );

    void persistStudentProgress(courseId, {
      status: nextStatus,
      progress: nextProgress,
      completedSyllabusIds: nextSyllabus.filter((s) => s.completed).map((s) => s.id),
    });
  };

  const handleUpdateStatus = (courseId: string, status: CourseStatus) => {
    if (!isStudent) return;
    const target = courses.find((c) => c.id === courseId);
    if (!target) return;

    const nextProgress =
      status === 'completed'
        ? 100
        : status === 'pending'
          ? 0
          : target.progress === 0 || target.progress === 100
            ? 50
            : target.progress;

    const nextSyllabus =
      status === 'completed'
        ? target.syllabus.map((s) => ({ ...s, completed: true }))
        : status === 'pending'
          ? target.syllabus.map((s) => ({ ...s, completed: false }))
          : target.syllabus;

    setCourses((prev) =>
      prev.map((c) =>
        c.id === courseId
          ? { ...c, status, progress: nextProgress, syllabus: nextSyllabus }
          : c
      )
    );

    void persistStudentProgress(courseId, {
      status,
      progress: nextProgress,
      completedSyllabusIds: nextSyllabus.filter((s) => s.completed).map((s) => s.id),
    });
  };

  const handleUpdateProgress = (courseId: string, progress: number) => {
    if (!isStudent) return;
    const clamped = Math.max(0, Math.min(100, progress));
    const derivedStatus: CourseStatus =
      clamped === 100 ? 'completed' : clamped === 0 ? 'pending' : 'in_progress';

    setCourses((prev) =>
      prev.map((c) =>
        c.id === courseId ? { ...c, progress: clamped, status: derivedStatus } : c
      )
    );

    void persistStudentProgress(courseId, {
      status: derivedStatus,
      progress: clamped,
    });
  };

  const handleToggleSyllabusItem = (courseId: string, itemId: string) => {
    if (!isStudent) return;
    const target = courses.find((c) => c.id === courseId);
    if (!target) return;

    const updatedSyllabus = target.syllabus.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );
    const total = updatedSyllabus.length;
    const done = updatedSyllabus.filter((i) => i.completed).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : target.progress;
    const derivedStatus: CourseStatus =
      pct === 100 ? 'completed' : pct === 0 ? 'pending' : 'in_progress';

    setCourses((prev) =>
      prev.map((c) =>
        c.id === courseId
          ? { ...c, syllabus: updatedSyllabus, progress: pct, status: derivedStatus }
          : c
      )
    );

    void persistStudentProgress(courseId, {
      status: derivedStatus,
      progress: pct,
      completedSyllabusIds: updatedSyllabus.filter((s) => s.completed).map((s) => s.id),
    });
  };

  const handleUpdateNotes = (courseId: string, notes: string) => {
    if (!isStudent) return;
    setCourses((prev) =>
      prev.map((c) => (c.id === courseId ? { ...c, notes } : c))
    );

    const existingTimer = notesSaveTimersRef.current[courseId];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }
    notesSaveTimersRef.current[courseId] = window.setTimeout(() => {
      delete notesSaveTimersRef.current[courseId];
      void persistStudentProgress(courseId, { notes });
    }, 350);
  };

  const handleUpdateGrade = (courseId: string, gradePoints: number | undefined) => {
    if (!isStudent) return;
    setCourses((prev) =>
      prev.map((c) => (c.id === courseId ? { ...c, gradePoints } : c))
    );

    void persistStudentProgress(courseId, {
      gradePoints: typeof gradePoints === 'number' ? gradePoints : null,
    });
  };

  // Supervisor-only content management handlers
  const handleAddCourse = async (newCourse: Course) => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch('/api/portal/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCourse),
      });
      const data = (await res.json().catch(() => ({}))) as {
        course?: Course;
        error?: string;
      };
      if (!res.ok || !data.course) {
        throw new Error(data.error || 'تعذر إضافة المادة الدراسية.');
      }
      setCourses((prev) => [data.course!, ...prev]);
      setSelectedCourseId(data.course.id);
      setActiveTab(data.course.category === 'practical' ? 'practical' : 'theoretical');
      setTransferNotice({
        type: 'success',
        message: `تمت إضافة مادة "${data.course.title}" (${data.course.code}) بنجاح.`,
      });
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر إضافة المادة الدراسية.',
      });
    }
  };

  const handleUpdateCourseCredits = async (courseId: string, credits: number) => {
    if (!isSupervisor) return;
    const normalized = Math.max(1, Math.min(50, Math.round(credits)));
    try {
      const res = await authorizedFetch(
        `/api/portal/courses/${encodeURIComponent(courseId)}/credits`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credits: normalized }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        course?: Course;
        error?: string;
      };
      if (!res.ok || !data.course) {
        throw new Error(data.error || 'تعذر تحديث عدد ساعات المادة.');
      }
      setCourses((prev) =>
        prev.map((c) => (c.id === courseId ? { ...c, credits: data.course!.credits } : c))
      );
      setTransferNotice({
        type: 'success',
        message: `تم تحديث ساعات مادة "${data.course.title}" إلى ${data.course.credits} ${data.course.credits === 1 ? 'ساعة' : data.course.credits === 2 ? 'ساعتين' : data.course.credits <= 10 ? 'ساعات' : 'ساعة'}.`,
      });
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر تحديث عدد ساعات المادة.',
      });
    }
  };

  const handleUpdateCourseRoom = async (courseId: string, roomNumber: string) => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch(
        `/api/portal/courses/${encodeURIComponent(courseId)}/room`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomNumber }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        course?: Course;
        error?: string;
      };
      if (!res.ok || !data.course) {
        throw new Error(data.error || 'تعذر تحديث رقم القاعة.');
      }
      setCourses((prev) =>
        prev.map((c) => (c.id === courseId ? { ...c, roomNumber: data.course!.roomNumber } : c))
      );
      setTransferNotice({
        type: 'success',
        message: data.course.roomNumber
          ? `تم تحديث رقم قاعة مادة "${data.course.title}" إلى ${data.course.roomNumber}.`
          : `تمت إزالة رقم القاعة لمادة "${data.course.title}".`,
      });
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر تحديث رقم القاعة.',
      });
    }
  };

  const handleAttachPdf = async (courseId: string, file: File) => {
    if (!isSupervisor) return;
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setTransferNotice({
        type: 'error',
        message: 'يرجى اختيار ملف بصيغة PDF فقط.',
      });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setTransferNotice({
        type: 'error',
        message: 'الحد الأقصى لحجم ملف PDF هو 15 ميجابايت.',
      });
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const res = await authorizedFetch(
        `/api/portal/courses/${encodeURIComponent(courseId)}/pdfs`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/pdf',
            'X-File-Name': encodeURIComponent(file.name),
          },
          body: buffer,
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        attachment?: CoursePdfAttachment;
        error?: string;
      };
      if (!res.ok || !data.attachment) {
        throw new Error(data.error || 'تعذر رفع ملف PDF إلى الخادم.');
      }
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? { ...c, pdfAttachments: [...(c.pdfAttachments || []), data.attachment!] }
            : c
        )
      );
      setLastDeleted(null);
      setTransferNotice({
        type: 'success',
        message: `تم إرفاق ملف "${data.attachment.name}" بنجاح.`,
      });
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'تعذر حفظ ملف PDF على الخادم. حاول اختيار ملف أصغر حجماً.',
      });
    }
  };

  const handleRemovePdf = async (courseId: string, attachmentId: string) => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch(
        `/api/portal/courses/${encodeURIComponent(courseId)}/pdfs/${encodeURIComponent(attachmentId)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'تعذر حذف الملف.');
      }
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? {
                ...c,
                pdfAttachments: (c.pdfAttachments || []).filter(
                  (att) => att.id !== attachmentId
                ),
              }
            : c
        )
      );
      if (previewPdf?.attachment.id === attachmentId) {
        setPreviewPdf(null);
      }
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر حذف الملف.',
      });
    }
  };

  const resolveImageMimeType = (file: File): CourseImageMimeType | null => {
    const t = file.type.toLowerCase();
    if (
      t === 'image/png' ||
      t === 'image/jpeg' ||
      t === 'image/webp'
    ) {
      return t;
    }
    if (t === 'image/jpg') return 'image/jpeg';
    const name = file.name.toLowerCase();
    if (name.endsWith('.png')) return 'image/png';
    if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
    if (name.endsWith('.webp')) return 'image/webp';
    return null;
  };

  const handleAttachImage = async (courseId: string, file: File) => {
    if (!isSupervisor) return;
    const mimeType = resolveImageMimeType(file);
    if (!mimeType) {
      setTransferNotice({
        type: 'error',
        message: 'يرجى اختيار صورة بصيغة PNG أو JPEG أو WebP فقط.',
      });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setTransferNotice({
        type: 'error',
        message: 'الحد الأقصى لحجم الصورة هو 10 ميجابايت.',
      });
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const res = await authorizedFetch(
        `/api/portal/courses/${encodeURIComponent(courseId)}/images`,
        {
          method: 'POST',
          headers: {
            'Content-Type': mimeType,
            'X-File-Name': encodeURIComponent(file.name),
          },
          body: buffer,
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        attachment?: CourseImageAttachment;
        error?: string;
      };
      if (!res.ok || !data.attachment) {
        throw new Error(data.error || 'تعذر رفع الصورة إلى الخادم.');
      }
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? {
                ...c,
                imageAttachments: [...(c.imageAttachments || []), data.attachment!],
              }
            : c
        )
      );
      setLastDeleted(null);
      setTransferNotice({
        type: 'success',
        message: `تم إرفاق صورة "${data.attachment.name}" بنجاح.`,
      });
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'تعذر حفظ الصورة على الخادم. حاول اختيار صورة أصغر حجماً.',
      });
    }
  };

  const handleRemoveImage = async (courseId: string, attachmentId: string) => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch(
        `/api/portal/courses/${encodeURIComponent(courseId)}/images/${encodeURIComponent(attachmentId)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'تعذر حذف الصورة.');
      }
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? {
                ...c,
                imageAttachments: (c.imageAttachments || []).filter(
                  (att) => att.id !== attachmentId
                ),
              }
            : c
        )
      );
      if (previewImage?.attachment.id === attachmentId) {
        setPreviewImage(null);
      }
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر حذف الصورة.',
      });
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!isSupervisor) return;
    const idx = courses.findIndex((c) => c.id === courseId);
    if (idx === -1) return;
    const target = courses[idx];
    try {
      const res = await authorizedFetch(
        `/api/portal/courses/${encodeURIComponent(courseId)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'تعذر حذف المادة.');
      }
      const remaining = courses.filter((c) => c.id !== courseId);
      setCourses(remaining);
      setLastDeleted({ course: target, index: idx });
      if (
        previewPdf &&
        target.pdfAttachments?.some((att) => att.id === previewPdf.attachment.id)
      ) {
        setPreviewPdf(null);
      }
      if (
        previewImage &&
        target.imageAttachments?.some((att) => att.id === previewImage.attachment.id)
      ) {
        setPreviewImage(null);
      }
      if (selectedCourseId === courseId) {
        setSelectedCourseId(remaining[0]?.id || null);
      }
      setTransferNotice({
        type: 'success',
        message: `تم حذف مادة "${target.title}" (${target.code}).`,
      });
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر حذف المادة.',
      });
    }
  };

  const handleUndoDelete = async () => {
    if (!isSupervisor || !lastDeleted) return;
    try {
      const res = await authorizedFetch('/api/portal/courses/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lastDeleted),
      });
      const data = (await res.json().catch(() => ({}))) as {
        courses?: Course[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.courses)) {
        throw new Error(data.error || 'تعذر استعادة المادة.');
      }
      setCourses(data.courses);
      setSelectedCourseId(lastDeleted.course.id);
      setTransferNotice({
        type: 'success',
        message: `تمت استعادة مادة "${lastDeleted.course.title}".`,
      });
      setLastDeleted(null);
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر استعادة المادة.',
      });
    }
  };

  const handleAddScheduleSlot = async (item: Omit<WeeklyScheduleItem, 'id'>) => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch('/api/portal/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      const data = (await res.json().catch(() => ({}))) as {
        slot?: WeeklyScheduleItem;
        error?: string;
      };
      if (!res.ok || !data.slot) {
        throw new Error(data.error || 'تعذر إضافة الحصة للجدول.');
      }
      setWeeklySchedule((prev) => [...prev, data.slot!]);
      setLastDeletedSlot(null);
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر إضافة الحصة للجدول.',
      });
    }
  };

  const handleUpdateScheduleSlot = async (
    id: string,
    item: Omit<WeeklyScheduleItem, 'id'>
  ) => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch(
        `/api/portal/schedule/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        slot?: WeeklyScheduleItem;
        error?: string;
      };
      if (!res.ok || !data.slot) {
        throw new Error(data.error || 'تعذر تحديث الحصة.');
      }
      setWeeklySchedule((prev) =>
        prev.map((slot) => (slot.id === id ? data.slot! : slot))
      );
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر تحديث الحصة.',
      });
    }
  };

  const handleDeleteScheduleSlot = async (id: string) => {
    if (!isSupervisor) return;
    const idx = weeklySchedule.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const target = weeklySchedule[idx];
    try {
      const res = await authorizedFetch(
        `/api/portal/schedule/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'تعذر حذف الحصة.');
      }
      setWeeklySchedule((prev) => prev.filter((s) => s.id !== id));
      setLastDeletedSlot({ item: target, index: idx });
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر حذف الحصة.',
      });
    }
  };

  const handleUndoDeleteScheduleSlot = async () => {
    if (!isSupervisor || !lastDeletedSlot) return;
    try {
      const res = await authorizedFetch('/api/portal/schedule/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lastDeletedSlot),
      });
      const data = (await res.json().catch(() => ({}))) as {
        weeklySchedule?: WeeklyScheduleItem[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.weeklySchedule)) {
        throw new Error(data.error || 'تعذر استعادة الحصة.');
      }
      setWeeklySchedule(data.weeklySchedule);
      setLastDeletedSlot(null);
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر استعادة الحصة.',
      });
    }
  };

  const handleResetSchedule = async () => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch('/api/portal/schedule/reset', {
        method: 'POST',
      });
      const data = (await res.json().catch(() => ({}))) as {
        weeklySchedule?: WeeklyScheduleItem[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.weeklySchedule)) {
        throw new Error(data.error || 'تعذر استعادة الجدول الافتراضي.');
      }
      setWeeklySchedule(data.weeklySchedule);
      setLastDeletedSlot(null);
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر استعادة الجدول الافتراضي.',
      });
    }
  };

  const handleAddExam = async (item: Omit<ExamScheduleItem, 'id'>) => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch('/api/portal/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      const data = (await res.json().catch(() => ({}))) as {
        exam?: ExamScheduleItem;
        error?: string;
      };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'تعذر إضافة الاختبار.');
      }
      setExamSchedule((prev) => [...prev, data.exam!]);
      setLastDeletedExam(null);
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر إضافة الاختبار.',
      });
    }
  };

  const handleUpdateExam = async (id: string, item: Omit<ExamScheduleItem, 'id'>) => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch(
        `/api/portal/exams/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        exam?: ExamScheduleItem;
        error?: string;
      };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'تعذر تحديث الاختبار.');
      }
      setExamSchedule((prev) =>
        prev.map((ex) => (ex.id === id ? data.exam! : ex))
      );
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر تحديث الاختبار.',
      });
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (!isSupervisor) return;
    const idx = examSchedule.findIndex((ex) => ex.id === id);
    if (idx === -1) return;
    const target = examSchedule[idx];
    try {
      const res = await authorizedFetch(
        `/api/portal/exams/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'تعذر حذف الاختبار.');
      }
      setExamSchedule((prev) => prev.filter((ex) => ex.id !== id));
      setLastDeletedExam({ item: target, index: idx });
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر حذف الاختبار.',
      });
    }
  };

  const handleUndoDeleteExam = async () => {
    if (!isSupervisor || !lastDeletedExam) return;
    try {
      const res = await authorizedFetch('/api/portal/exams/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lastDeletedExam),
      });
      const data = (await res.json().catch(() => ({}))) as {
        examSchedule?: ExamScheduleItem[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.examSchedule)) {
        throw new Error(data.error || 'تعذر استعادة الاختبار.');
      }
      setExamSchedule(data.examSchedule);
      setLastDeletedExam(null);
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر استعادة الاختبار.',
      });
    }
  };

  const handleResetExams = async () => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch('/api/portal/exams/reset', {
        method: 'POST',
      });
      const data = (await res.json().catch(() => ({}))) as {
        examSchedule?: ExamScheduleItem[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.examSchedule)) {
        throw new Error(data.error || 'تعذر استعادة جداول الاختبارات.');
      }
      setExamSchedule(data.examSchedule);
      setLastDeletedExam(null);
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر استعادة جداول الاختبارات.',
      });
    }
  };

  const handleResetPlan = async () => {
    if (!isSupervisor) return;
    try {
      const res = await authorizedFetch('/api/portal/courses/reset', {
        method: 'POST',
      });
      const data = (await res.json().catch(() => ({}))) as {
        courses?: Course[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.courses)) {
        throw new Error(data.error || 'تعذر استعادة الخطة الدراسية.');
      }
      setCourses(data.courses);
      setSelectedYear('all');
      setSelectedSemester('all');
      setSelectedStatus('all');
      setSearchQuery('');
      setSelectedCourseId(data.courses[5]?.id || data.courses[0]?.id || null);
      setTransferNotice({
        type: 'success',
        message: 'تمت استعادة الخطة الدراسية الافتراضية.',
      });
    } catch (err) {
      setTransferNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر استعادة الخطة الدراسية.',
      });
    }
  };

  const yearLabel = (year: AcademicYear) => {
    const map: Record<AcademicYear, string> = {
      1: 'السنة الأولى',
      2: 'السنة الثانية',
      3: 'السنة الثالثة',
      4: 'السنة الرابعة',
    };
    return map[year];
  };

  if (!authSession) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginScreen
          isDark={isDark}
          onToggleDark={() => setIsDark((d) => !d)}
          onAuthenticated={(session) => setAuthSession(session)}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 bg-horizon-canvas text-slate-900 dark:text-slate-100 flex flex-col print:hidden">
      {/* Unified App Shell Top Header (Signature Madrasati Emerald-Teal Chrome) */}
      <header className="sticky top-0 z-30 bg-madrasati-header text-white shadow-sm">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          {/* Right Zone (RTL Start): Drawer Menu + Brand Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              aria-label="فتح القائمة الجانبية"
              className="min-w-[44px] min-h-[44px] -mr-1.5 rounded-xl text-white hover:bg-white/15 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Menu className="w-6 h-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              dir="ltr"
              className="font-display text-base sm:text-lg font-bold tracking-wider text-white whitespace-nowrap truncate"
            >
              IT HORIZON
            </button>
          </div>

          {/* Left Zone (RTL End): Compact App Action Icons & Primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isSupervisor && (
              <>
                <button
                  type="button"
                  onClick={() => setIsStudentsModalOpen(true)}
                  title="إدارة حسابات الطلاب"
                  aria-label="إدارة حسابات الطلاب"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-white/14 hover:bg-white/22 border border-white/20 rounded-xl transition-colors whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>الطلاب</span>
                </button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setIsAddModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold text-[#006458] bg-white hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>إضافة مادة</span>
                </motion.button>
              </>
            )}

            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/14 hover:bg-white/22 border border-white/20 inline-flex items-center justify-center text-white transition-colors"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
              className="hidden sm:inline-flex min-w-[40px] min-h-[40px] rounded-xl bg-white/10 hover:bg-red-500/80 border border-white/20 items-center justify-center text-white transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Docked White App Tab Strip (Desktop & Tablet — Mobile uses Thumb-Zone Bottom App Bar) */}
        <div className="hidden md:block bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
          <div className="max-w-[1440px] mx-auto px-2 sm:px-6 lg:px-8">
            <nav
              role="tablist"
              aria-label="أقسام التطبيق"
              className="flex items-center justify-start gap-6 overflow-x-auto"
            >
              {(
                [
                  { id: 'all', label: 'مقرراتي', count: stats.totalCourses, icon: <LayoutGrid className="w-4 h-4" aria-hidden="true" /> },
                  { id: 'theoretical', label: 'النظرية', count: stats.theoreticalCount, icon: <BookOpen className="w-4 h-4" aria-hidden="true" /> },
                  { id: 'practical', label: 'العملية', count: stats.practicalCount, icon: <Monitor className="w-4 h-4" aria-hidden="true" /> },
                  { id: 'schedule', label: 'جدولي', count: weeklySchedule.length, icon: <CalendarDays className="w-4 h-4" aria-hidden="true" /> },
                  { id: 'exams', label: 'التقويم', count: examSchedule.length, icon: <CalendarClock className="w-4 h-4" aria-hidden="true" /> },
                  { id: 'analytics', label: 'الإحصائيات', count: null, icon: <BarChart3 className="w-4 h-4" aria-hidden="true" /> },
                ] as const
              ).map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'text-sky-700 dark:text-sky-300 font-bold'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {tab.count !== null && (
                      <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                        ({tab.count})
                      </span>
                    )}
                    {isSelected && (
                      <motion.span
                        layoutId="active-main-tab"
                        transition={TAB_SPRING}
                        className="absolute bottom-0 right-1 left-1 h-[3px] rounded-t-full bg-sky-600 dark:bg-sky-400"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Main App Content */}
      <main id="top" className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-8 space-y-5">
        {/* Compact Academic Welcome & Progress Strip */}
        <section className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: SETTLE_EASE }}
            className="bg-madrasati-header text-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs overflow-hidden relative flex items-center justify-between gap-4"
          >
            <div className="space-y-2 min-w-0 relative z-10">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/90">
                <span className="inline-flex items-center gap-1.5">
                  {authSession.user.role === 'supervisor' ? (
                    <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  ) : (
                    <User className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate max-w-[180px]">{authSession.user.displayName}</span>
                </span>
                <span aria-hidden="true" className="text-white/50">·</span>
                <span className="text-white/85">
                  {authSession.user.role === 'supervisor' ? 'وضع المشرف' : 'حساب الطالب'}
                </span>
                <span aria-hidden="true" className="text-white/50">·</span>
                <span className="font-mono text-white/90 tabular-nums">
                  {stats.totalCredits} ساعة معتمدة
                </span>
              </div>

              <h1 className="text-lg sm:text-2xl font-bold text-white leading-snug">
                بوابة تخصص تقنية المعلومات (IT)
              </h1>

              {isSupervisor && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setIsStudentsModalOpen(true)}
                    className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#006458] bg-white rounded-xl"
                  >
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>حسابات الطلاب</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetPlan}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-white/14 hover:bg-white/22 border border-white/20 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إعادة ضبط الخطة</span>
                  </button>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center justify-center shrink-0 relative z-10">
              <AcademicBannerArt className="w-36 lg:w-44 h-auto" />
            </div>
          </motion.div>

          {/* Export / Import Status Feedback Banner */}
          <AnimatePresence>
            {transferNotice && (
              <motion.div
                key="transfer-notice"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={FAST_TRANSITION}
                role="status"
                aria-live="polite"
                className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-xs font-medium ${
                  transferNotice.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                    : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-800 dark:text-red-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  {transferNotice.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{transferNotice.message}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {lastDeleted && (
                    <button
                      type="button"
                      onClick={handleUndoDelete}
                      className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                    >
                      تراجع
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setTransferNotice(null);
                      setLastDeleted(null);
                    }}
                    aria-label="إغلاق الإشعار"
                    className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 4-Column Summary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: 0, ease: SETTLE_EASE }}
              whileHover={{ y: -2 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  الساعات المعتمدة المنجزة
                </span>
                <BarChart3 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <strong className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {stats.completedCredits} / {stats.totalCredits}
                </strong>
                <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
                  {stats.overallPct}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <motion.div
                  className="h-full w-full rounded-full bg-sky-600 dark:bg-sky-500"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: stats.overallPct / 100 }}
                  transition={{ duration: 0.45, ease: SETTLE_EASE }}
                  style={{ transformOrigin: 'right' }}
                />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: 0.04, ease: SETTLE_EASE }}
              whileHover={{ y: -2 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  المواد المكتملة
                </span>
                <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <strong className="font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {stats.completedCount}
                </strong>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  من أصل {stats.totalCourses} مادة
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: 0.08, ease: SETTLE_EASE }}
              whileHover={{ y: -2 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  قيد الدراسة حالياً
                </span>
                <Clock3 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <strong className="font-mono text-xl font-bold text-sky-700 dark:text-sky-400 tabular-nums">
                  {stats.inProgressCount}
                </strong>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {stats.pendingCount} قيد الانتظار
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: 0.12, ease: SETTLE_EASE }}
              whileHover={{ y: -2 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  توزيع الخطة (نظري / عملي)
                </span>
                <Monitor className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <strong className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {stats.theoreticalCount} / {stats.practicalCount}
                </strong>
                <span className="text-xs text-teal-700 dark:text-teal-300 font-medium">
                  {stats.practicalCount} مقرر عملي
                </span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Search & Secondary Filters Bar (only on Course List tabs) */}
        {activeTab !== 'analytics' && activeTab !== 'schedule' && activeTab !== 'exams' && (
          <section aria-label="تصفية وبحث المواد" className="space-y-2.5">
            {/* Mobile Course Category Switcher (All / Theoretical / Practical) */}
            <div className="md:hidden grid grid-cols-3 gap-1.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-1 rounded-2xl shadow-xs">
              {(
                [
                  { id: 'all', label: 'الكل', count: stats.totalCourses },
                  { id: 'theoretical', label: 'النظرية', count: stats.theoreticalCount },
                  { id: 'practical', label: 'العملية', count: stats.practicalCount },
                ] as const
              ).map((cat) => {
                const active = activeTab === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveTab(cat.id)}
                    className={`min-h-[40px] px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-white/85' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      ({cat.count})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 sm:p-3.5 shadow-xs flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم، الرمز، القاعة، أو الأداة..."
                  aria-label="البحث في المواد الدراسية"
                  className="w-full min-h-[40px] pr-9 pl-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <select
                value={selectedYear}
                onChange={(e) =>
                  setSelectedYear(
                    e.target.value === 'all'
                      ? 'all'
                      : (Number(e.target.value) as AcademicYear)
                  )
                }
                aria-label="تصفية حسب السنة الدراسية"
                className="min-h-[40px] px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                <option value="all">جميع السنوات</option>
                <option value={1}>السنة الأولى</option>
                <option value={2}>السنة الثانية</option>
                <option value={3}>السنة الثالثة</option>
                <option value={4}>السنة الرابعة</option>
              </select>

              <select
                value={selectedSemester}
                onChange={(e) =>
                  setSelectedSemester(
                    e.target.value === 'all' ? 'all' : (Number(e.target.value) as 1 | 2)
                  )
                }
                aria-label="تصفية حسب الفصل الدراسي"
                className="min-h-[40px] px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                <option value="all">كل الفصول</option>
                <option value={1}>الفصل الأول</option>
                <option value={2}>الفصل الثاني</option>
              </select>

              <select
                value={selectedStatus}
                onChange={(e) =>
                  setSelectedStatus(e.target.value as CourseStatus | 'all')
                }
                aria-label="تصفية حسب حالة المادة"
                className="min-h-[40px] px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                <option value="all">جميع الحالات</option>
                <option value="in_progress">قيد الدراسة</option>
                <option value="completed">مكتملة</option>
                <option value="pending">قيد الانتظار</option>
              </select>
            </div>
          </section>
        )}

        {/* Main Workspace Viewport */}
        <AnimatePresence mode="wait">
          {activeTab === 'analytics' ? (
            <motion.div
              key="view-analytics"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={FAST_TRANSITION}
            >
              <ProgressAnalyticsView
                courses={courses}
                onSelectYearTab={(year, semester) => {
                  setSelectedYear(year);
                  setSelectedSemester(semester ?? 'all');
                  setActiveTab('all');
                }}
              />
            </motion.div>
          ) : activeTab === 'schedule' ? (
            <motion.div
              key="view-schedule"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={FAST_TRANSITION}
            >
              <WeeklyScheduleView
                schedule={weeklySchedule}
                courses={courses}
                canManageContent={isSupervisor}
                onAddSlot={handleAddScheduleSlot}
                onUpdateSlot={handleUpdateScheduleSlot}
                onDeleteSlot={handleDeleteScheduleSlot}
                onUndoDeleteSlot={handleUndoDeleteScheduleSlot}
                canUndoDelete={Boolean(lastDeletedSlot)}
                lastDeletedTitle={lastDeletedSlot?.item.courseTitle}
                onResetSchedule={handleResetSchedule}
                onOpenCourse={(courseId) => {
                  const targetCourse = courses.find((c) => c.id === courseId);
                  setSelectedCourseId(courseId);
                  setActiveTab(targetCourse?.category ?? 'theoretical');
                  if (window.innerWidth < 1024) {
                    setIsMobileDetailOpen(true);
                  }
                }}
              />
            </motion.div>
          ) : activeTab === 'exams' ? (
            <motion.div
              key="view-exams"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={FAST_TRANSITION}
            >
              <ExamsScheduleView
                exams={examSchedule}
                courses={courses}
                canManageContent={isSupervisor}
                onAddExam={handleAddExam}
                onUpdateExam={handleUpdateExam}
                onDeleteExam={handleDeleteExam}
                onUndoDeleteExam={handleUndoDeleteExam}
                canUndoDelete={Boolean(lastDeletedExam)}
                lastDeletedTitle={lastDeletedExam?.item.courseTitle}
                onResetExams={handleResetExams}
                onOpenCourse={(courseId) => {
                  const targetCourse = courses.find((c) => c.id === courseId);
                  setSelectedCourseId(courseId);
                  setActiveTab(targetCourse?.category ?? 'theoretical');
                  if (window.innerWidth < 1024) {
                    setIsMobileDetailOpen(true);
                  }
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="view-courses"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={FAST_TRANSITION}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Courses List Column */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-6">
                {/* Practical Labs Quick Helper Banner when in Practical Tab */}
                <AnimatePresence mode="wait">
                  {activeTab === 'practical' && (
                    <motion.div
                      key="practical-helper"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={FAST_TRANSITION}
                      className="p-4 rounded-xl bg-teal-50/70 dark:bg-teal-950/35 border border-teal-200/80 dark:border-teal-800/60 flex items-start gap-3"
                    >
                      <Monitor
                        className="w-5 h-5 text-teal-700 dark:text-teal-300 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-0.5">
                        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          دليل المقررات والمواد العملية
                        </h2>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          يعرض هذا القسم المقررات العملية والتطبيقية فقط، مع توضيح مقر التطبيق والأدوات التقنية وقائمة التجارب المطلوبة لكل مادة.
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'theoretical' && (
                    <motion.div
                      key="theoretical-helper"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={FAST_TRANSITION}
                      className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-900/60 flex items-start gap-3"
                    >
                      <BookOpen
                        className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-0.5">
                        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          المقررات النظرية والأسس العلمية
                        </h2>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          يضم هذا القسم المقررات النظرية التي تبني الفهم الهندسي والرياضي لتقنية المعلومات مثل الخوارزميات، الشبكات، الأمن السيبراني، وهندسة البرمجيات.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

              {/* Empty state */}
              {groupedByYear.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    لا توجد مواد مطابقة لمعايير التصفية الحالية.
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    جرّب مسح نص البحث أو تغيير السنة الدراسية أو حالة المادة.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedYear('all');
                      setSelectedSemester('all');
                      setSelectedStatus('all');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors"
                  >
                    عرض جميع المواد في هذا التبويب
                  </button>
                </div>
              ) : (
                groupedByYear.map((group) => (
                  <section key={group.year} className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                        {yearLabel(group.year)}
                      </h2>
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {group.items.length} {group.items.length === 1 ? 'مادة' : 'مواد'}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {group.items.map((course, courseIndex) => (
                        <CourseListItem
                          key={course.id}
                          index={courseIndex}
                          course={course}
                          isSelected={course.id === selectedCourseId}
                          authToken={authSession.token}
                          canManageContent={isSupervisor}
                          canTrackProgress={isStudent}
                          onSelect={(c) => {
                            setSelectedCourseId(c.id);
                            setIsMobileDetailOpen(true);
                          }}
                          onCycleStatus={handleCycleStatus}
                          onDelete={handleDeleteCourse}
                          onAttachPdf={handleAttachPdf}
                          onPreviewPdf={(attachment, courseTitle) =>
                            setPreviewPdf({ attachment, courseTitle })
                          }
                          onRemovePdf={handleRemovePdf}
                          onAttachImage={handleAttachImage}
                          onPreviewImage={(attachment, courseTitle) =>
                            setPreviewImage({ attachment, courseTitle })
                          }
                          onRemoveImage={handleRemoveImage}
                          onUnauthorized={handleLogout}
                        />
                      ))}
                    </div>
                  </section>
                ))
              )}
            </div>

            {/* Sticky Course Detail Inspector Column (Desktop only) */}
            <div className="hidden lg:block lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
              <CourseDetailPanel
                course={selectedCourse}
                allCourses={courses}
                authToken={authSession.token}
                canManageContent={isSupervisor}
                canTrackProgress={isStudent}
                canUseNotes={isStudent}
                onSelectCourse={(id) => setSelectedCourseId(id)}
                onClose={() => setSelectedCourseId(null)}
                onUpdateStatus={handleUpdateStatus}
                onUpdateProgress={handleUpdateProgress}
                onToggleSyllabusItem={handleToggleSyllabusItem}
                onUpdateNotes={handleUpdateNotes}
                onUpdateGrade={handleUpdateGrade}
                onUpdateCredits={isSupervisor ? handleUpdateCourseCredits : undefined}
                onUpdateRoomNumber={isSupervisor ? handleUpdateCourseRoom : undefined}
                onDeleteCourse={handleDeleteCourse}
                onAttachPdf={handleAttachPdf}
                onPreviewPdf={(attachment, courseTitle) =>
                  setPreviewPdf({ attachment, courseTitle })
                }
                onRemovePdf={handleRemovePdf}
                onAttachImage={handleAttachImage}
                onPreviewImage={(attachment, courseTitle) =>
                  setPreviewImage({ attachment, courseTitle })
                }
                onRemoveImage={handleRemoveImage}
                onUnauthorized={handleLogout}
              />
            </div>

            {/* Full-Screen Mobile Course Detail Modal */}
            <AnimatePresence>
              {isMobileDetailOpen && selectedCourse && (
                <motion.div
                  key="mobile-course-detail-modal"
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 24 }}
                  transition={MODAL_TRANSITION}
                  className="fixed inset-0 z-50 lg:hidden bg-white dark:bg-slate-900 flex flex-col"
                  role="dialog"
                  aria-modal="true"
                  aria-label={`تفاصيل مادة ${selectedCourse.title}`}
                >
                  <CourseDetailPanel
                    course={selectedCourse}
                    allCourses={courses}
                    authToken={authSession.token}
                    canManageContent={isSupervisor}
                    canTrackProgress={isStudent}
                    canUseNotes={isStudent}
                    onSelectCourse={(id) => setSelectedCourseId(id)}
                    isFullScreenModal
                    onClose={() => setIsMobileDetailOpen(false)}
                    onUpdateStatus={handleUpdateStatus}
                    onUpdateProgress={handleUpdateProgress}
                    onToggleSyllabusItem={handleToggleSyllabusItem}
                    onUpdateNotes={handleUpdateNotes}
                    onUpdateGrade={handleUpdateGrade}
                    onUpdateCredits={isSupervisor ? handleUpdateCourseCredits : undefined}
                    onUpdateRoomNumber={isSupervisor ? handleUpdateCourseRoom : undefined}
                    onDeleteCourse={(id) => {
                      handleDeleteCourse(id);
                      setIsMobileDetailOpen(false);
                    }}
                    onAttachPdf={handleAttachPdf}
                    onPreviewPdf={(attachment, courseTitle) =>
                      setPreviewPdf({ attachment, courseTitle })
                    }
                    onRemovePdf={handleRemovePdf}
                    onAttachImage={handleAttachImage}
                    onPreviewImage={(attachment, courseTitle) =>
                      setPreviewImage({ attachment, courseTitle })
                    }
                    onRemoveImage={handleRemoveImage}
                    onUnauthorized={handleLogout}
                  />
                </motion.div>
              )}
            </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Floating Frosted-Glass Bottom Navigation Bar with Curved Active Cradle */}
      <FloatingGlassBottomNav
        items={[
          { id: 'all', label: 'مقرراتي', icon: LayoutGrid },
          { id: 'theoretical', label: 'النظرية', icon: BookOpen },
          { id: 'practical', label: 'العملية', icon: Monitor },
          { id: 'schedule', label: 'جدولي', icon: CalendarDays },
          { id: 'exams', label: 'التقويم', icon: CalendarClock },
          { id: 'analytics', label: 'الإحصائيات', icon: BarChart3 },
        ]}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isDark={isDark}
      />

      {/* Add Course Modal (Supervisor only) */}
      {isSupervisor && (
        <AddCourseModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onAddCourse={handleAddCourse}
        />
      )}

      {/* In-App PDF Attachment Preview Modal */}
      <PdfPreviewModal
        attachment={previewPdf?.attachment || null}
        courseTitle={previewPdf?.courseTitle}
        token={authSession.token}
        onClose={() => setPreviewPdf(null)}
        onUnauthorized={handleLogout}
      />

      {/* In-App Image Attachment Lightbox Modal */}
      <ImagePreviewModal
        attachment={previewImage?.attachment || null}
        courseTitle={previewImage?.courseTitle}
        token={authSession.token}
        onClose={() => setPreviewImage(null)}
        onUnauthorized={handleLogout}
      />

      {/* Supervisor Students Management Modal */}
      {isSupervisor && (
        <SupervisorStudentsModal
          isOpen={isStudentsModalOpen}
          token={authSession.token}
          onClose={() => setIsStudentsModalOpen(false)}
          onUnauthorized={handleLogout}
        />
      )}

      {/* Signature Emerald-Teal Slide-Out Side Navigation Drawer */}
      <SideNavDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        user={authSession.user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isDark={isDark}
        onToggleDark={() => setIsDark((d) => !d)}
        onOpenAddCourse={isSupervisor ? () => setIsAddModalOpen(true) : undefined}
        onOpenStudentsModal={isSupervisor ? () => setIsStudentsModalOpen(true) : undefined}
        onResetPlan={isSupervisor ? handleResetPlan : undefined}
        onLogout={handleLogout}
      />
      </div>
    </MotionConfig>
  );
}
