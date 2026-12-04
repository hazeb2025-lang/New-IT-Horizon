import { ExamScheduleItem } from '../types/course';
import portalSeed from './portalSeed.json';

export const INITIAL_EXAMS_SCHEDULE: ExamScheduleItem[] =
  portalSeed.examSchedule as ExamScheduleItem[];
