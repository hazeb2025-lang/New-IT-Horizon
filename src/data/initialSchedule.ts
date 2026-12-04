import { WeekDay, WeeklyScheduleItem } from '../types/course';
import portalSeed from './portalSeed.json';

export const WEEK_DAYS: { key: WeekDay; label: string; shortLabel: string }[] = [
  { key: 'sunday', label: 'الأحد', shortLabel: 'أحد' },
  { key: 'monday', label: 'الاثنين', shortLabel: 'إثنين' },
  { key: 'tuesday', label: 'الثلاثاء', shortLabel: 'ثلاثاء' },
  { key: 'wednesday', label: 'الأربعاء', shortLabel: 'أربعاء' },
  { key: 'thursday', label: 'الخميس', shortLabel: 'خميس' },
  { key: 'saturday', label: 'السبت', shortLabel: 'سبت' },
];

export const INITIAL_WEEKLY_SCHEDULE: WeeklyScheduleItem[] =
  portalSeed.weeklySchedule as WeeklyScheduleItem[];
