export type CourseCategory = 'theoretical' | 'practical';

export type CourseStatus = 'pending' | 'in_progress' | 'completed';

export type AcademicYear = 1 | 2 | 3 | 4;

export interface SyllabusItem {
  id: string;
  title: string;
  completed: boolean;
}

export type CourseImageMimeType =
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp';

export interface CoursePdfAttachment {
  id: string;
  name: string;
  size: number;
  addedAt: string;
}

export interface CourseImageAttachment {
  id: string;
  name: string;
  mimeType: CourseImageMimeType;
  size: number;
  addedAt: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  englishTitle: string;
  category: CourseCategory;
  year: AcademicYear;
  semester: 1 | 2;
  credits: number;
  status: CourseStatus;
  progress: number;
  description: string;
  prerequisite?: string;
  roomNumber?: string;
  labLocation?: string;
  tools?: string[];
  syllabus: SyllabusItem[];
  notes?: string;
  gradePoints?: number;
  pdfAttachments?: CoursePdfAttachment[];
  imageAttachments?: CourseImageAttachment[];
  isCustom?: boolean;
}

export type WeekDay =
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'saturday';

export interface WeeklyScheduleItem {
  id: string;
  courseId?: string;
  courseCode: string;
  courseTitle: string;
  category: CourseCategory;
  day: WeekDay;
  startTime: string;
  endTime: string;
  location?: string;
  instructorOrNote?: string;
}

export type ExamPeriod = 'monthly' | 'final';

export interface ExamScheduleItem {
  id: string;
  period: ExamPeriod;
  courseId?: string;
  courseCode: string;
  courseTitle: string;
  category: CourseCategory;
  examDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  location?: string;
  seatOrGroup?: string;
}

export type ActiveTab =
  | 'all'
  | 'theoretical'
  | 'practical'
  | 'schedule'
  | 'exams'
  | 'analytics';
