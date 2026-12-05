import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import {
  getSupabaseAdmin,
  getSupabaseHealth,
  requireSupabaseUser,
  type SupabaseAuthenticatedRequest,
} from './server/supabase.ts';

type UserRole = 'student' | 'supervisor';
type CourseCategory = 'theoretical' | 'practical';
type CourseStatus = 'pending' | 'in_progress' | 'completed';
type AcademicYear = 1 | 2 | 3 | 4;
type WeekDay = 'sunday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'saturday';
type ExamPeriod = 'monthly' | 'final';

interface SyllabusItem {
  id: string;
  title: string;
  completed: boolean;
}

type CourseImageMimeType = 'image/png' | 'image/jpeg' | 'image/webp';

interface CoursePdfAttachment {
  id: string;
  name: string;
  size: number;
  addedAt: string;
}

interface CourseImageAttachment {
  id: string;
  name: string;
  mimeType: CourseImageMimeType;
  size: number;
  addedAt: string;
}

interface CourseRecord {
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
  isCustom?: boolean;
  pdfAttachments?: CoursePdfAttachment[];
  imageAttachments?: CourseImageAttachment[];
}

interface WeeklyScheduleRecord {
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

interface ExamScheduleRecord {
  id: string;
  period: ExamPeriod;
  courseId?: string;
  courseCode: string;
  courseTitle: string;
  category: CourseCategory;
  examDate: string;
  startTime: string;
  endTime: string;
  location?: string;
  seatOrGroup?: string;
}

interface PortalStore {
  courses: CourseRecord[];
  weeklySchedule: WeeklyScheduleRecord[];
  examSchedule: ExamScheduleRecord[];
}

interface PortalCourseRow {
  id: string;
  code: string;
  title: string;
  english_title: string;
  category: CourseCategory;
  year: number;
  semester: number;
  credits: number;
  status: CourseStatus;
  progress: number;
  description: string;
  prerequisite: string | null;
  room_number: string | null;
  lab_location: string | null;
  tools: string[] | null;
  syllabus: SyllabusItem[] | null;
  notes: string | null;
  grade_points: number | null;
  is_custom: boolean;
  pdf_attachments: CoursePdfAttachment[] | null;
  image_attachments: CourseImageAttachment[] | null;
}

interface PortalScheduleRow {
  id: string;
  course_id: string | null;
  course_code: string;
  course_title: string;
  category: CourseCategory;
  day: WeekDay;
  start_time: string;
  end_time: string;
  location: string | null;
  instructor_or_note: string | null;
}

interface PortalExamRow {
  id: string;
  period: ExamPeriod;
  course_id: string | null;
  course_code: string;
  course_title: string;
  category: CourseCategory;
  exam_date: string;
  start_time: string;
  end_time: string;
  location: string | null;
  seat_or_group: string | null;
}

interface StudentCourseProgress {
  status?: CourseStatus;
  progress?: number;
  completedSyllabusIds?: string[];
  gradePoints?: number | null;
  notes?: string;
}

type StudentProgressStore = Record<string, Record<string, StudentCourseProgress>>;

interface StudentRecord {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
  updatedAt?: string;
}

interface StudentAccountRow {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  salt: string;
  created_at: string;
  updated_at: string;
}

interface StudentSummaryRow {
  id: string;
  username: string;
  display_name: string;
  created_at: string;
}

interface SupervisorRecord {
  email: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  claimedAt: string;
}

interface AuthStore {
  supervisor?: SupervisorRecord;
  students: StudentRecord[];
}

interface SessionPayload {
  sub: string;
  role: UserRole;
  identifier: string;
  displayName: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: SessionPayload;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(process.env.VERCEL ? os.tmpdir() : __dirname, '.data');
const PDF_DIR = path.join(DATA_DIR, 'pdfs');
const IMAGE_DIR = path.join(DATA_DIR, 'images');
const STORE_PATH = path.join(DATA_DIR, 'auth-store.json');
const PROGRESS_STORE_PATH = path.join(DATA_DIR, 'student-progress.json');
const SEED_PATH = path.resolve(__dirname, 'src', 'data', 'portalSeed.json');

const authSessionSecret = process.env.AUTH_SESSION_SECRET?.trim();
if (process.env.VERCEL && !authSessionSecret) {
  throw new Error('AUTH_SESSION_SECRET must be configured in Vercel project settings.');
}
const SESSION_SECRET: Buffer = authSessionSecret
  ? Buffer.from(authSessionSecret, 'utf8')
  : crypto.randomBytes(32);

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const USERNAME_RE = /^[\p{L}\p{N}._ -]{2,32}$/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BIDI_OR_ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const SAFE_PDF_ID_RE = /^pdf-[a-f0-9-]+$/i;
const SAFE_IMAGE_ID_RE = /^img-[a-f0-9-]+$/i;
const IMAGE_EXT_MAP: Record<CourseImageMimeType, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

function stripBidiAndTrim(value: string): string {
  return value.replace(BIDI_OR_ZERO_WIDTH_RE, '').trim();
}

function normalizeUsername(value: string): string {
  return stripBidiAndTrim(value).replace(/\s+/g, ' ').toLowerCase();
}
const VALID_DAYS = new Set<WeekDay>([
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'saturday',
]);

function ensureStoreDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PDF_DIR)) {
    fs.mkdirSync(PDF_DIR, { recursive: true });
  }
  if (!fs.existsSync(IMAGE_DIR)) {
    fs.mkdirSync(IMAGE_DIR, { recursive: true });
  }
}

function writeJsonAtomic(targetPath: string, data: unknown): void {
  ensureStoreDir();
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, targetPath);
}

function loadSeedData(): PortalStore {
  const raw = fs.readFileSync(SEED_PATH, 'utf8');
  const parsed = JSON.parse(raw) as Partial<PortalStore>;
  const courses = Array.isArray(parsed.courses)
    ? parsed.courses.map((c) => {
        const { notes: _omitNotes, ...rest } = c;
        return rest as CourseRecord;
      })
    : [];
  const weeklySchedule = Array.isArray(parsed.weeklySchedule) ? parsed.weeklySchedule : [];
  const examSchedule = Array.isArray(parsed.examSchedule) ? parsed.examSchedule : [];
  return { courses, weeklySchedule, examSchedule };
}

function readAuthStore(): AuthStore {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { students: [] };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AuthStore>;
    return {
      supervisor: parsed.supervisor,
      students: Array.isArray(parsed.students) ? parsed.students : [],
    };
  } catch {
    return { students: [] };
  }
}

function writeAuthStore(store: AuthStore): void {
  writeJsonAtomic(STORE_PATH, store);
}

function getSupabaseAdminClient() {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    throw new Error('Configure SUPABASE_URL and SUPABASE_SECRET_KEY for persistent storage.');
  }
  return supabase;
}

function mapStudentRow(row: StudentAccountRow): StudentRecord {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    passwordHash: row.password_hash,
    salt: row.salt,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function findStudentById(id: string): Promise<StudentRecord | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from('students')
    .select('id, username, display_name, password_hash, salt, created_at, updated_at')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? mapStudentRow(data) : null;
}

async function findStudentByUsername(username: string): Promise<StudentRecord | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from('students')
    .select('id, username, display_name, password_hash, salt, created_at, updated_at')
    .eq('username', username)
    .maybeSingle();
  if (error) throw error;
  return data ? mapStudentRow(data) : null;
}

function respondWithStudentStoreError(res: Response, error: unknown): void {
  console.error('Supabase student account operation failed:', error);
  res.status(503).json({
    error: 'تعذر الوصول إلى قاعدة بيانات الطلاب. تحقق من إعدادات Supabase وتشغيل ترحيل قاعدة البيانات.',
  });
}

function normalizePortalStore(value: unknown): PortalStore {
  const parsed =
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Partial<PortalStore>)
      : {};
  const seed = loadSeedData();
  return {
    courses: Array.isArray(parsed.courses) ? parsed.courses : seed.courses,
    weeklySchedule: Array.isArray(parsed.weeklySchedule)
      ? parsed.weeklySchedule
      : seed.weeklySchedule,
    examSchedule: Array.isArray(parsed.examSchedule) ? parsed.examSchedule : seed.examSchedule,
  };
}

function mapPortalCourse(row: PortalCourseRow): CourseRecord {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    englishTitle: row.english_title,
    category: row.category,
    year: row.year as AcademicYear,
    semester: row.semester as 1 | 2,
    credits: row.credits,
    status: row.status,
    progress: row.progress,
    description: row.description,
    prerequisite: row.prerequisite || undefined,
    roomNumber: row.room_number || undefined,
    labLocation: row.lab_location || undefined,
    tools: row.tools || undefined,
    syllabus: row.syllabus || [],
    notes: row.notes || undefined,
    gradePoints: row.grade_points ?? undefined,
    isCustom: row.is_custom,
    pdfAttachments: row.pdf_attachments || undefined,
    imageAttachments: row.image_attachments || undefined,
  };
}

function mapPortalSchedule(row: PortalScheduleRow): WeeklyScheduleRecord {
  return {
    id: row.id,
    courseId: row.course_id || undefined,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    category: row.category,
    day: row.day,
    startTime: row.start_time,
    endTime: row.end_time,
    location: row.location || undefined,
    instructorOrNote: row.instructor_or_note || undefined,
  };
}

function mapPortalExam(row: PortalExamRow): ExamScheduleRecord {
  return {
    id: row.id,
    period: row.period,
    courseId: row.course_id || undefined,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    category: row.category,
    examDate: row.exam_date,
    startTime: row.start_time,
    endTime: row.end_time,
    location: row.location || undefined,
    seatOrGroup: row.seat_or_group || undefined,
  };
}

function toPortalCourseRow(course: CourseRecord): PortalCourseRow {
  return {
    id: course.id,
    code: course.code,
    title: course.title,
    english_title: course.englishTitle,
    category: course.category,
    year: course.year,
    semester: course.semester,
    credits: course.credits,
    status: course.status,
    progress: course.progress,
    description: course.description,
    prerequisite: course.prerequisite || null,
    room_number: course.roomNumber || null,
    lab_location: course.labLocation || null,
    tools: course.tools || [],
    syllabus: course.syllabus,
    notes: course.notes || null,
    grade_points: course.gradePoints ?? null,
    is_custom: course.isCustom ?? false,
    pdf_attachments: course.pdfAttachments || [],
    image_attachments: course.imageAttachments || [],
  };
}

function toPortalScheduleRow(slot: WeeklyScheduleRecord): PortalScheduleRow {
  return {
    id: slot.id,
    course_id: slot.courseId || null,
    course_code: slot.courseCode,
    course_title: slot.courseTitle,
    category: slot.category,
    day: slot.day,
    start_time: slot.startTime,
    end_time: slot.endTime,
    location: slot.location || null,
    instructor_or_note: slot.instructorOrNote || null,
  };
}

function toPortalExamRow(exam: ExamScheduleRecord): PortalExamRow {
  return {
    id: exam.id,
    period: exam.period,
    course_id: exam.courseId || null,
    course_code: exam.courseCode,
    course_title: exam.courseTitle,
    category: exam.category,
    exam_date: exam.examDate,
    start_time: exam.startTime,
    end_time: exam.endTime,
    location: exam.location || null,
    seat_or_group: exam.seatOrGroup || null,
  };
}

type PortalTableName = 'courses' | 'weekly_schedule' | 'exam_schedule';

async function getPortalTableIds(
  table: PortalTableName
): Promise<string[]> {
  const { data, error } = await getSupabaseAdminClient().from(table).select('id');
  if (error) throw error;
  return ((data || []) as { id: string }[]).map((row) => row.id);
}

async function upsertPortalRows<T extends { id: string }>(
  table: PortalTableName,
  rows: T[]
): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await getSupabaseAdminClient()
    .from(table)
    .upsert(rows, { onConflict: 'id' });
  if (error) throw error;
}

async function deleteStalePortalRows(
  table: PortalTableName,
  existingIds: string[],
  currentIds: string[]
): Promise<void> {
  const currentIdSet = new Set(currentIds);
  const staleIds = existingIds.filter((id) => !currentIdSet.has(id));
  if (staleIds.length === 0) return;
  const { error } = await getSupabaseAdminClient().from(table).delete().in('id', staleIds);
  if (error) throw error;
}

async function readPortalStore(): Promise<PortalStore> {
  const supabase = getSupabaseAdminClient();
  const [courseResult, scheduleResult, examResult, metadataResult] = await Promise.all([
    supabase.from('courses').select('*'),
    supabase.from('weekly_schedule').select('*'),
    supabase.from('exam_schedule').select('*'),
    supabase.from('portal_metadata').select('initialized').eq('id', 'current').maybeSingle(),
  ]);
  if (courseResult.error) throw courseResult.error;
  if (scheduleResult.error) throw scheduleResult.error;
  if (examResult.error) throw examResult.error;
  if (metadataResult.error) throw metadataResult.error;

  const courseRows = (courseResult.data || []) as PortalCourseRow[];
  const scheduleRows = (scheduleResult.data || []) as PortalScheduleRow[];
  const examRows = (examResult.data || []) as PortalExamRow[];
  const relationalStore: PortalStore = {
    courses: courseRows.map(mapPortalCourse),
    weeklySchedule: scheduleRows.map(mapPortalSchedule),
    examSchedule: examRows.map(mapPortalExam),
  };
  if (metadataResult.data?.initialized) return relationalStore;

  const { data: legacyData, error: legacyError } = await supabase
    .from('portal_store')
    .select('payload')
    .eq('id', 'current')
    .maybeSingle();
  if (legacyError) throw legacyError;

  const hasRelationalRows =
    courseRows.length > 0 || scheduleRows.length > 0 || examRows.length > 0;
  const initialStore = legacyData?.payload
    ? normalizePortalStore(legacyData.payload)
    : hasRelationalRows
      ? relationalStore
      : loadSeedData();
  await writePortalStore(initialStore);
  return initialStore;
}

async function writePortalStore(store: PortalStore): Promise<void> {
  const [courseIds, scheduleIds, examIds] = await Promise.all([
    getPortalTableIds('courses'),
    getPortalTableIds('weekly_schedule'),
    getPortalTableIds('exam_schedule'),
  ]);

  await upsertPortalRows('courses', store.courses.map(toPortalCourseRow));
  await upsertPortalRows('weekly_schedule', store.weeklySchedule.map(toPortalScheduleRow));
  await upsertPortalRows('exam_schedule', store.examSchedule.map(toPortalExamRow));

  await deleteStalePortalRows(
    'weekly_schedule',
    scheduleIds,
    store.weeklySchedule.map((slot) => slot.id)
  );
  await deleteStalePortalRows(
    'exam_schedule',
    examIds,
    store.examSchedule.map((exam) => exam.id)
  );
  await deleteStalePortalRows(
    'courses',
    courseIds,
    store.courses.map((course) => course.id)
  );

  const { error } = await getSupabaseAdminClient()
    .from('portal_metadata')
    .upsert({ id: 'current', initialized: true }, { onConflict: 'id' });
  if (error) throw error;
}

function portalRoute(
  handler: (req: AuthenticatedRequest, res: Response) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    void handler(req as AuthenticatedRequest, res).catch((error: unknown) => {
      if (res.headersSent) {
        next(error);
        return;
      }
      console.error('Supabase portal store operation failed:', error);
      res.status(503).json({
        error: 'تعذر حفظ أو قراءة بيانات المواد من Supabase. تحقق من الإعدادات وتشغيل ترحيل قاعدة البيانات.',
      });
    });
  };
}

function readProgressStore(): StudentProgressStore {
  try {
    if (!fs.existsSync(PROGRESS_STORE_PATH)) {
      return {};
    }
    const raw = fs.readFileSync(PROGRESS_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as StudentProgressStore;
    }
    return {};
  } catch {
    return {};
  }
}

function writeProgressStore(store: StudentProgressStore): void {
  writeJsonAtomic(PROGRESS_STORE_PATH, store);
}

function resolvePdfFilePath(pdfId: string): string | null {
  if (!SAFE_PDF_ID_RE.test(pdfId)) return null;
  const resolved = path.resolve(PDF_DIR, `${pdfId}.pdf`);
  if (!resolved.startsWith(PDF_DIR + path.sep)) return null;
  return resolved;
}

function deletePdfFileQuietly(pdfId: string): void {
  const filePath = resolvePdfFilePath(pdfId);
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // ignore cleanup failures
  }
}

function detectImageMime(buffer: Buffer): CourseImageMimeType | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function isAllowedImageMime(value: unknown): value is CourseImageMimeType {
  return (
    value === 'image/png' ||
    value === 'image/jpeg' ||
    value === 'image/webp'
  );
}

function resolveImageFilePath(imageId: string, mimeType: CourseImageMimeType): string | null {
  if (!SAFE_IMAGE_ID_RE.test(imageId)) return null;
  const ext = IMAGE_EXT_MAP[mimeType];
  if (!ext) return null;
  const resolved = path.resolve(IMAGE_DIR, `${imageId}${ext}`);
  if (!resolved.startsWith(IMAGE_DIR + path.sep)) return null;
  return resolved;
}

function deleteImageFileQuietly(imageId: string, mimeType?: CourseImageMimeType): void {
  const candidates = mimeType ? [mimeType] : (Object.keys(IMAGE_EXT_MAP) as CourseImageMimeType[]);
  for (const mime of candidates) {
    const filePath = resolveImageFilePath(imageId, mime);
    if (!filePath) continue;
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // ignore cleanup failures
    }
  }
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeEqualStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signSessionToken(payload: Omit<SessionPayload, 'exp' | 'iat'>): string {
  const now = Date.now();
  const fullPayload: SessionPayload = {
    ...payload,
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (
      !parsed ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.iat !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    if (parsed.role !== 'student' && parsed.role !== 'supervisor') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getSupervisorMode(store: AuthStore): 'env' | 'claimed' | 'unclaimed' {
  const envEmail = process.env.SUPERVISOR_EMAIL?.trim();
  const envPass = process.env.SUPERVISOR_PASSWORD?.trim();
  if (envEmail && envPass) return 'env';
  if (store.supervisor) return 'claimed';
  return 'unclaimed';
}

async function verifyActiveAccountForSession(payload: SessionPayload): Promise<boolean> {
  if (payload.role === 'student') {
    const student = await findStudentById(payload.sub);
    if (!student) return false;
    if (normalizeUsername(student.username) !== normalizeUsername(payload.identifier)) {
      return false;
    }
    const updatedMs = Date.parse(student.updatedAt || student.createdAt);
    if (Number.isFinite(updatedMs) && payload.iat < updatedMs - 1000) {
      return false;
    }
    return true;
  }

  const store = readAuthStore();
  const mode = getSupervisorMode(store);
  if (mode === 'unclaimed') return false;
  if (mode === 'env') {
    const envEmail = process.env.SUPERVISOR_EMAIL?.trim().toLowerCase() || '';
    return Boolean(envEmail) && safeEqualStrings(payload.identifier.toLowerCase(), envEmail);
  }

  const sup = store.supervisor;
  if (!sup) return false;
  if (!safeEqualStrings(payload.identifier.toLowerCase(), sup.email.toLowerCase())) {
    return false;
  }
  const claimedMs = Date.parse(sup.claimedAt);
  if (Number.isFinite(claimedMs) && payload.iat < claimedMs - 1000) {
    return false;
  }
  return true;
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة أو تم تحديث بيانات الحساب. يرجى إعادة تسجيل الدخول.' });
    return;
  }
  try {
    if (!(await verifyActiveAccountForSession(payload))) {
      res.status(401).json({
        error: 'انتهت صلاحية الجلسة أو تم تحديث بيانات الحساب. يرجى إعادة تسجيل الدخول.',
      });
      return;
    }
  } catch (error) {
    respondWithStudentStoreError(res, error);
    return;
  }
  res.setHeader('Cache-Control', 'private, no-store');
  req.authUser = payload;
  next();
}

function requireSupervisor(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (req.authUser?.role !== 'supervisor') {
      res.status(403).json({ error: 'هذه الصلاحية متاحة للمشرف فقط.' });
      return;
    }
    next();
  });
}

function requireStudent(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (req.authUser?.role !== 'student') {
      res.status(403).json({ error: 'ملاحظات الطالب متاحة لحسابات الطلاب فقط.' });
      return;
    }
    next();
  });
}

function sanitizeScheduleInput(raw: unknown): Omit<WeeklyScheduleRecord, 'id'> | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim().toUpperCase().slice(0, 20) : '';
  const courseTitle = typeof body.courseTitle === 'string' ? body.courseTitle.trim().slice(0, 120) : '';
  const category = body.category === 'practical' ? 'practical' : body.category === 'theoretical' ? 'theoretical' : null;
  const day = typeof body.day === 'string' && VALID_DAYS.has(body.day as WeekDay) ? (body.day as WeekDay) : null;
  const startTime = typeof body.startTime === 'string' ? body.startTime.trim() : '';
  const endTime = typeof body.endTime === 'string' ? body.endTime.trim() : '';

  if (!courseCode || !courseTitle || !category || !day) return null;
  if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) return null;

  return {
    courseId: typeof body.courseId === 'string' && body.courseId.trim() ? body.courseId.trim().slice(0, 64) : undefined,
    courseCode,
    courseTitle,
    category,
    day,
    startTime,
    endTime,
    location: typeof body.location === 'string' && body.location.trim() ? body.location.trim().slice(0, 100) : undefined,
    instructorOrNote:
      typeof body.instructorOrNote === 'string' && body.instructorOrNote.trim()
        ? body.instructorOrNote.trim().slice(0, 160)
        : undefined,
  };
}

function sanitizeExamInput(raw: unknown): Omit<ExamScheduleRecord, 'id'> | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const period = body.period === 'final' ? 'final' : body.period === 'monthly' ? 'monthly' : null;
  const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim().toUpperCase().slice(0, 20) : '';
  const courseTitle = typeof body.courseTitle === 'string' ? body.courseTitle.trim().slice(0, 120) : '';
  const category = body.category === 'practical' ? 'practical' : body.category === 'theoretical' ? 'theoretical' : null;
  const examDate = typeof body.examDate === 'string' ? body.examDate.trim() : '';
  const startTime = typeof body.startTime === 'string' ? body.startTime.trim() : '';
  const endTime = typeof body.endTime === 'string' ? body.endTime.trim() : '';

  if (!period || !courseCode || !courseTitle || !category) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return null;
  if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) return null;

  return {
    period,
    courseId: typeof body.courseId === 'string' && body.courseId.trim() ? body.courseId.trim().slice(0, 64) : undefined,
    courseCode,
    courseTitle,
    category,
    examDate,
    startTime,
    endTime,
    location: typeof body.location === 'string' && body.location.trim() ? body.location.trim().slice(0, 100) : undefined,
    seatOrGroup:
      typeof body.seatOrGroup === 'string' && body.seatOrGroup.trim()
        ? body.seatOrGroup.trim().slice(0, 160)
        : undefined,
  };
}

function sanitizeCourseInput(raw: unknown): CourseRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase().slice(0, 20) : '';
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
  const category = body.category === 'practical' ? 'practical' : body.category === 'theoretical' ? 'theoretical' : null;
  const yearNum = Number(body.year);
  const semesterNum = Number(body.semester);
  const creditsNum = Number(body.credits);

  const roundedCredits = Math.round(creditsNum);

  if (!code || !title || !category) return null;
  if (![1, 2, 3, 4].includes(yearNum) || ![1, 2].includes(semesterNum)) return null;
  if (!Number.isFinite(creditsNum) || roundedCredits < 1 || roundedCredits > 50) return null;

  const id =
    typeof body.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(body.id.trim())
      ? body.id.trim()
      : `custom-${crypto.randomUUID().slice(0, 8)}`;

  const syllabus: SyllabusItem[] = Array.isArray(body.syllabus)
    ? body.syllabus
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .slice(0, 50)
        .map((s, idx) => ({
          id:
            typeof s.id === 'string' && s.id.trim()
              ? s.id.trim().slice(0, 64)
              : `${id}-topic-${idx}`,
          title: typeof s.title === 'string' ? s.title.trim().slice(0, 200) : '',
          completed: Boolean(s.completed),
        }))
        .filter((s) => s.title.length > 0)
    : [];

  const tools = Array.isArray(body.tools)
    ? body.tools
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim().slice(0, 40))
        .slice(0, 20)
    : undefined;

  const pdfAttachments = Array.isArray(body.pdfAttachments)
    ? body.pdfAttachments.filter(
        (att): att is CoursePdfAttachment =>
          Boolean(
            att &&
              typeof att === 'object' &&
              typeof (att as CoursePdfAttachment).id === 'string' &&
              SAFE_PDF_ID_RE.test((att as CoursePdfAttachment).id) &&
              typeof (att as CoursePdfAttachment).name === 'string'
          )
      )
    : undefined;

  const imageAttachments = Array.isArray(body.imageAttachments)
    ? body.imageAttachments.filter(
        (att): att is CourseImageAttachment =>
          Boolean(
            att &&
              typeof att === 'object' &&
              typeof (att as CourseImageAttachment).id === 'string' &&
              SAFE_IMAGE_ID_RE.test((att as CourseImageAttachment).id) &&
              typeof (att as CourseImageAttachment).name === 'string' &&
              isAllowedImageMime((att as CourseImageAttachment).mimeType)
          )
      )
    : undefined;

  return {
    id,
    code,
    title,
    englishTitle:
      typeof body.englishTitle === 'string' && body.englishTitle.trim()
        ? body.englishTitle.trim().slice(0, 140)
        : code,
    category,
    year: yearNum as AcademicYear,
    semester: semesterNum as 1 | 2,
    credits: roundedCredits,
    status:
      body.status === 'completed' || body.status === 'in_progress' ? body.status : 'pending',
    progress:
      typeof body.progress === 'number' && Number.isFinite(body.progress)
        ? Math.max(0, Math.min(100, Math.round(body.progress)))
        : 0,
    description:
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 600)
        : category === 'practical'
          ? 'مادة عملية تطبيقية ضمن مسار تخصص تقنية المعلومات.'
          : 'مادة نظرية تأسيسية ضمن مسار تخصص تقنية المعلومات.',
    prerequisite:
      typeof body.prerequisite === 'string' && body.prerequisite.trim()
        ? body.prerequisite.trim().slice(0, 40)
        : undefined,
    roomNumber:
      category === 'theoretical' && typeof body.roomNumber === 'string' && body.roomNumber.trim()
        ? body.roomNumber.trim().slice(0, 60)
        : undefined,
    labLocation:
      category === 'practical' && typeof body.labLocation === 'string' && body.labLocation.trim()
        ? body.labLocation.trim().slice(0, 100)
        : undefined,
    tools: category === 'practical' && tools && tools.length > 0 ? tools : undefined,
    syllabus,
    isCustom: Boolean(body.isCustom ?? true),
    pdfAttachments,
    imageAttachments,
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  // Auth status (non-sensitive summary)
  app.get('/api/auth/status', async (_req: Request, res: Response) => {
    try {
      const store = readAuthStore();
      const supervisorMode = getSupervisorMode(store);
      const { count, error } = await getSupabaseAdminClient()
        .from('students')
        .select('id', { count: 'exact', head: true });
      if (error) throw error;
      res.json({
        supervisorConfigured: supervisorMode !== 'unclaimed',
        supervisorMode,
        studentCount: count || 0,
      });
    } catch (error) {
      respondWithStudentStoreError(res, error);
    }
  });

  // Student login (username + password)
  app.post('/api/auth/student/login', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const rawUsername = typeof body?.username === 'string' ? normalizeUsername(body.username) : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!rawUsername || !password) {
      res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' });
      return;
    }

    try {
      const student = await findStudentByUsername(rawUsername);
      if (!student || !verifyPassword(password, student.salt, student.passwordHash)) {
        res.status(401).json({
          error:
            'اسم المستخدم أو كلمة المرور غير صحيحة. تواصل مع المشرف الأكاديمي في حال نسيان البيانات.',
        });
        return;
      }

      const token = signSessionToken({
        sub: student.id,
        role: 'student',
        identifier: student.username,
        displayName: student.displayName,
      });

      res.json({
        token,
        user: {
          id: student.id,
          role: 'student',
          username: student.username,
          displayName: student.displayName,
        },
      });
    } catch (error) {
      respondWithStudentStoreError(res, error);
    }
  });

  // First-run Supervisor claim (atomic, locked once claimed or env-configured)
  app.post('/api/auth/supervisor/claim', (req: Request, res: Response) => {
    const store = readAuthStore();
    if (getSupervisorMode(store) !== 'unclaimed') {
      res.status(409).json({
        error: 'تم إعداد حساب المشرف مسبقاً. يرجى تسجيل الدخول بالبريد الإلكتروني وكلمة المرور.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawEmail =
      typeof body?.email === 'string' ? stripBidiAndTrim(body.email).toLowerCase() : '';
    const rawDisplayName =
      typeof body?.displayName === 'string' && stripBidiAndTrim(body.displayName).length >= 2
        ? stripBidiAndTrim(body.displayName).slice(0, 60)
        : 'المشرف الأكاديمي';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!EMAIL_RE.test(rawEmail)) {
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'كلمة مرور المشرف يجب أن تكون 8 أحرف على الأقل.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    store.supervisor = {
      email: rawEmail,
      displayName: rawDisplayName,
      passwordHash: hash,
      salt,
      claimedAt: new Date().toISOString(),
    };
    writeAuthStore(store);

    const token = signSessionToken({
      sub: 'supervisor',
      role: 'supervisor',
      identifier: rawEmail,
      displayName: rawDisplayName,
    });

    res.status(201).json({
      token,
      user: {
        id: 'supervisor',
        role: 'supervisor',
        email: rawEmail,
        displayName: rawDisplayName,
      },
    });
  });

  // Supervisor login (email + password)
  app.post('/api/auth/supervisor/login', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const rawEmail =
      typeof body?.email === 'string' ? stripBidiAndTrim(body.email).toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!EMAIL_RE.test(rawEmail) || !password) {
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح وكلمة المرور.' });
      return;
    }

    const store = readAuthStore();
    const mode = getSupervisorMode(store);

    if (mode === 'unclaimed') {
      res.status(403).json({
        error: 'لم يتم إعداد حساب المشرف بعد. قم بإنشاء بيانات المشرف أولاً.',
      });
      return;
    }

    if (mode === 'env') {
      const envPassword = process.env.SUPERVISOR_PASSWORD?.trim() || '';
      const envEmail = process.env.SUPERVISOR_EMAIL?.trim().toLowerCase() || '';
      const emailOk = Boolean(envEmail) && safeEqualStrings(rawEmail, envEmail);
      const passOk = Boolean(envPassword) && safeEqualStrings(password, envPassword);

      if (!emailOk || !passOk) {
        res.status(401).json({ error: 'البريد الإلكتروني أو كلمة مرور المشرف غير صحيحة.' });
        return;
      }

      const token = signSessionToken({
        sub: 'supervisor',
        role: 'supervisor',
        identifier: rawEmail,
        displayName: 'المشرف الأكاديمي',
      });

      res.json({
        token,
        user: {
          id: 'supervisor',
          role: 'supervisor',
          email: rawEmail,
          displayName: 'المشرف الأكاديمي',
        },
      });
      return;
    }

    // Claimed supervisor verification
    const sup = store.supervisor;
    if (
      !sup ||
      !safeEqualStrings(rawEmail, sup.email) ||
      !verifyPassword(password, sup.salt, sup.passwordHash)
    ) {
      res.status(401).json({ error: 'البريد الإلكتروني أو كلمة مرور المشرف غير صحيحة.' });
      return;
    }

    const token = signSessionToken({
      sub: 'supervisor',
      role: 'supervisor',
      identifier: sup.email,
      displayName: sup.displayName,
    });

    res.json({
      token,
      user: {
        id: 'supervisor',
        role: 'supervisor',
        email: sup.email,
        displayName: sup.displayName,
      },
    });
  });

  // Defense-in-depth authentication & role guard for all data reads and mutations
  const PUBLIC_API_PATHS = new Set([
    '/auth/status',
    '/auth/student/login',
    '/auth/supervisor/login',
    '/auth/supervisor/claim',
    '/supabase/me',
  ]);
  const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

  app.use('/api', (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (PUBLIC_API_PATHS.has(req.path)) {
      next();
      return;
    }

    requireAuth(req, res, () => {
      if (MUTATING_METHODS.has(req.method)) {
        if (
          req.path.startsWith('/portal') ||
          req.path.startsWith('/supervisor') ||
          req.path === '/auth/supervisor/credentials' ||
          req.path === '/supabase/sync'
        ) {
          if (req.authUser?.role !== 'supervisor') {
            res.status(403).json({ error: 'تحديث هذه البيانات متاح للمشرف المصادق عليه فقط.' });
            return;
          }
        } else if (req.path.startsWith('/student')) {
          if (req.authUser?.role !== 'student') {
            res.status(403).json({ error: 'تحديث بيانات التقدم متاح للطالب المصادق عليه فقط.' });
            return;
          }
        }
      }
      next();
    });
  });

  // Supervisor-only: update supervisor email, display name, and password (when claimed in store)
  app.put(
    '/api/auth/supervisor/credentials',
    requireSupervisor,
    (req: AuthenticatedRequest, res: Response) => {
      const store = readAuthStore();
      const mode = getSupervisorMode(store);

      if (mode === 'env') {
        res.status(409).json({
          error:
            'بيانات المشرف مضبوطة حالياً عبر متغيرات البيئة (Secrets). لتعديلها أو إعادة إنشائها من التطبيق، عدّل أو أزل SUPERVISOR_EMAIL و SUPERVISOR_PASSWORD من إعدادات الأسرار.',
        });
        return;
      }

      if (!store.supervisor) {
        res.status(409).json({
          error: 'لم يتم إنشاء حساب المشرف بعد. يمكنك إعداده مباشرة من شاشة تسجيل الدخول.',
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      const currentPassword =
        typeof body?.currentPassword === 'string' ? body.currentPassword : '';
      const rawEmail =
        typeof body?.email === 'string' ? stripBidiAndTrim(body.email).toLowerCase() : '';
      const rawDisplayName =
        typeof body?.displayName === 'string' && stripBidiAndTrim(body.displayName).length >= 2
          ? stripBidiAndTrim(body.displayName).slice(0, 60)
          : store.supervisor.displayName;
      const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

      if (!currentPassword || !verifyPassword(currentPassword, store.supervisor.salt, store.supervisor.passwordHash)) {
        res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة.' });
        return;
      }
      if (!EMAIL_RE.test(rawEmail)) {
        res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
        return;
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.' });
        return;
      }

      const { salt, hash } = hashPassword(newPassword);
      store.supervisor = {
        email: rawEmail,
        displayName: rawDisplayName,
        passwordHash: hash,
        salt,
        claimedAt: new Date().toISOString(),
      };
      writeAuthStore(store);

      const token = signSessionToken({
        sub: 'supervisor',
        role: 'supervisor',
        identifier: rawEmail,
        displayName: rawDisplayName,
      });

      res.json({
        token,
        user: {
          id: 'supervisor',
          role: 'supervisor',
          email: rawEmail,
          displayName: rawDisplayName,
        },
      });
    }
  );

  // Current authenticated session info
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    res.json({
      user:
        authUser.role === 'supervisor'
          ? {
              id: authUser.sub,
              role: 'supervisor',
              email: authUser.identifier,
              displayName: authUser.displayName,
            }
          : {
              id: authUser.sub,
              role: 'student',
              username: authUser.identifier,
              displayName: authUser.displayName,
            },
    });
  });

  // Supervisor-only: view registered student accounts (sanitized, no password hashes)
  app.get(
    '/api/supervisor/students',
    requireSupervisor,
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const { data, error } = await getSupabaseAdminClient()
          .from('students')
          .select('id, username, display_name, created_at')
          .order('created_at', { ascending: true });
        if (error) throw error;

        const students: StudentSummaryRow[] = data || [];
        res.json({
          students: students.map((student) => ({
            id: student.id,
            username: student.username,
            displayName: student.display_name,
            createdAt: student.created_at,
          })),
        });
      } catch (error) {
        respondWithStudentStoreError(res, error);
      }
    }
  );

  // Supervisor-only: create a new student account
  app.post(
    '/api/supervisor/students',
    requireSupervisor,
    async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as Record<string, unknown> | undefined;
      const rawUsername =
        typeof body?.username === 'string' ? normalizeUsername(body.username) : '';
      const rawDisplayName =
        typeof body?.displayName === 'string'
          ? stripBidiAndTrim(body.displayName).replace(/\s+/g, ' ').slice(0, 60)
          : '';
      const password = typeof body?.password === 'string' ? body.password : '';

      if (!USERNAME_RE.test(rawUsername)) {
        res.status(400).json({
          error:
            'اسم المستخدم يجب أن يكون بين 2 و32 حرفاً (أحرف أو أرقام أو نقاط/شرطات سفلية).',
        });
        return;
      }
      if (rawDisplayName.length < 2) {
        res.status(400).json({ error: 'يرجى إدخال اسم الطالب الكامل (حرفان على الأقل).' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
        return;
      }

      const { salt, hash } = hashPassword(password);
      const now = new Date().toISOString();
      const student: StudentRecord = {
        id: crypto.randomUUID(),
        username: rawUsername,
        displayName: rawDisplayName,
        passwordHash: hash,
        salt,
        createdAt: now,
        updatedAt: now,
      };
      try {
        const { error } = await getSupabaseAdminClient()
          .from('students')
          .insert({
            id: student.id,
            username: student.username,
            display_name: student.displayName,
            password_hash: student.passwordHash,
            salt: student.salt,
            created_at: student.createdAt,
            updated_at: student.updatedAt,
          });
        if (error?.code === '23505') {
          res.status(409).json({ error: 'اسم المستخدم مسجل مسبقاً لطالب آخر.' });
          return;
        }
        if (error) throw error;

        res.status(201).json({
          student: {
            id: student.id,
            username: student.username,
            displayName: student.displayName,
            createdAt: student.createdAt,
          },
        });
      } catch (error) {
        respondWithStudentStoreError(res, error);
      }
    }
  );

  // Supervisor-only: reset a student's password
  app.patch(
    '/api/supervisor/students/:id/password',
    requireSupervisor,
    async (req: AuthenticatedRequest, res: Response) => {
      const targetId = req.params.id;
      const body = req.body as Record<string, unknown> | undefined;
      const password = typeof body?.password === 'string' ? body.password : '';

      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.' });
        return;
      }

      const { salt, hash } = hashPassword(password);
      try {
        const { data, error } = await getSupabaseAdminClient()
          .from('students')
          .update({
            salt,
            password_hash: hash,
            updated_at: new Date().toISOString(),
          })
          .eq('id', targetId)
          .select('id')
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          res.status(404).json({ error: 'حساب الطالب غير موجود.' });
          return;
        }
        res.json({ ok: true });
      } catch (error) {
        respondWithStudentStoreError(res, error);
      }
    }
  );

  // Supervisor-only: remove a student account
  app.delete(
    '/api/supervisor/students/:id',
    requireSupervisor,
    async (req: AuthenticatedRequest, res: Response) => {
      const targetId = req.params.id;
      try {
        const { data, error } = await getSupabaseAdminClient()
          .from('students')
          .delete()
          .eq('id', targetId)
          .select('id')
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          res.status(404).json({ error: 'حساب الطالب غير موجود.' });
          return;
        }

        const progressStore = readProgressStore();
        if (progressStore[targetId]) {
          delete progressStore[targetId];
          writeProgressStore(progressStore);
        }
        res.json({ ok: true });
      } catch (error) {
        respondWithStudentStoreError(res, error);
      }
    }
  );

  // --- Shared Portal Data (Read: any authenticated user; Mutate: Supervisor ONLY) ---
  app.get(
    '/api/portal',
    requireAuth,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const portal = await readPortalStore();
      const authUser = req.authUser!;

      if (authUser.role === 'student') {
        const progressStore = readProgressStore();
        const studentMap = progressStore[authUser.sub] || {};
        const mergedCourses = portal.courses.map((course) => {
          const entry = studentMap[course.id];
          if (!entry) {
            return { ...course, notes: '' };
          }
          const completedSet = Array.isArray(entry.completedSyllabusIds)
            ? new Set(entry.completedSyllabusIds)
            : null;
          return {
            ...course,
            status: entry.status ?? course.status,
            progress: typeof entry.progress === 'number' ? entry.progress : course.progress,
            gradePoints:
              entry.gradePoints === null
                ? undefined
                : typeof entry.gradePoints === 'number'
                  ? entry.gradePoints
                  : course.gradePoints,
            notes: typeof entry.notes === 'string' ? entry.notes : '',
            syllabus: completedSet
              ? course.syllabus.map((item) => ({
                  ...item,
                  completed: completedSet.has(item.id),
                }))
              : course.syllabus,
          };
        });
        res.json({
          courses: mergedCourses,
          weeklySchedule: portal.weeklySchedule,
          examSchedule: portal.examSchedule,
        });
        return;
      }

      // Supervisor view: never expose student notes
      const cleanCourses = portal.courses.map(({ notes: _omit, ...rest }) => rest);
      res.json({
        courses: cleanCourses,
        weeklySchedule: portal.weeklySchedule,
        examSchedule: portal.examSchedule,
      });
    })
  );

  // Courses (Supervisor only)
  app.post(
    '/api/portal/courses',
    requireSupervisor,
    portalRoute(async (req, res) => {
      const course = sanitizeCourseInput(req.body);
      if (!course) {
        res.status(400).json({ error: 'بيانات المادة الدراسية غير صالحة.' });
        return;
      }
      const portal = await readPortalStore();
      if (portal.courses.some((c) => c.id === course.id)) {
        course.id = `custom-${crypto.randomUUID().slice(0, 8)}`;
      }
      portal.courses.unshift(course);
      await writePortalStore(portal);
      res.status(201).json({ course });
    })
  );

  app.post(
    '/api/portal/courses/restore',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { course?: unknown; index?: unknown } | undefined;
      const course = sanitizeCourseInput(body?.course);
      if (!course) {
        res.status(400).json({ error: 'تعذر استعادة المادة: البيانات غير صالحة.' });
        return;
      }
      const portal = await readPortalStore();
      if (!portal.courses.some((c) => c.id === course.id)) {
        if (Array.isArray(course.pdfAttachments)) {
          course.pdfAttachments = course.pdfAttachments.filter((att) => {
            const p = resolvePdfFilePath(att.id);
            return Boolean(p && fs.existsSync(p));
          });
        }
        if (Array.isArray(course.imageAttachments)) {
          course.imageAttachments = course.imageAttachments.filter((att) => {
            const p = resolveImageFilePath(att.id, att.mimeType);
            return Boolean(p && fs.existsSync(p));
          });
        }
        const idxRaw = Number(body?.index);
        const insertAt = Number.isFinite(idxRaw)
          ? Math.max(0, Math.min(portal.courses.length, Math.round(idxRaw)))
          : 0;
        portal.courses.splice(insertAt, 0, course);
        await writePortalStore(portal);
      }
      res.json({ courses: portal.courses });
    })
  );

  app.patch(
    '/api/portal/courses/:id/credits',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const targetId = req.params.id;
      const body = req.body as { credits?: unknown } | undefined;
      const creditsNum = Number(body?.credits);
      if (
        !Number.isFinite(creditsNum) ||
        !Number.isInteger(creditsNum) ||
        creditsNum < 1 ||
        creditsNum > 50
      ) {
        res.status(400).json({
          error: 'عدد الساعات يجب أن يكون رقماً صحيحاً بين 1 و50 ساعة.',
        });
        return;
      }

      const portal = await readPortalStore();
      const target = portal.courses.find((c) => c.id === targetId);
      if (!target) {
        res.status(404).json({ error: 'المادة الدراسية غير موجودة.' });
        return;
      }

      target.credits = creditsNum;
      await writePortalStore(portal);
      const { notes: _omit, ...cleanCourse } = target;
      res.json({ course: cleanCourse });
    })
  );

  app.patch(
    '/api/portal/courses/:id/room',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const targetId = req.params.id;
      const body = req.body as { roomNumber?: unknown } | undefined;
      const rawRoom = typeof body?.roomNumber === 'string' ? body.roomNumber.trim().slice(0, 60) : '';

      const portal = await readPortalStore();
      const target = portal.courses.find((c) => c.id === targetId);
      if (!target) {
        res.status(404).json({ error: 'المادة الدراسية غير موجودة.' });
        return;
      }

      if (target.category !== 'theoretical') {
        res.status(400).json({ error: 'رقم القاعة مخصص للمواد النظرية.' });
        return;
      }

      target.roomNumber = rawRoom || undefined;
      await writePortalStore(portal);
      const { notes: _omit, ...cleanCourse } = target;
      res.json({ course: cleanCourse });
    })
  );

  app.delete(
    '/api/portal/courses/:id',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const targetId = req.params.id;
      const portal = await readPortalStore();
      const target = portal.courses.find((c) => c.id === targetId);
      if (!target) {
        res.status(404).json({ error: 'المادة الدراسية غير موجودة.' });
        return;
      }
      if (Array.isArray(target.pdfAttachments)) {
        target.pdfAttachments.forEach((att) => deletePdfFileQuietly(att.id));
      }
      if (Array.isArray(target.imageAttachments)) {
        target.imageAttachments.forEach((att) => deleteImageFileQuietly(att.id, att.mimeType));
      }
      portal.courses = portal.courses.filter((c) => c.id !== targetId);
      await writePortalStore(portal);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/portal/courses/reset',
    requireSupervisor,
    portalRoute(async (_req: AuthenticatedRequest, res: Response) => {
      const portal = await readPortalStore();
      portal.courses.forEach((c) => {
        c.pdfAttachments?.forEach((att) => deletePdfFileQuietly(att.id));
        c.imageAttachments?.forEach((att) => deleteImageFileQuietly(att.id, att.mimeType));
      });
      const seed = loadSeedData();
      portal.courses = seed.courses;
      await writePortalStore(portal);
      res.json({ courses: portal.courses });
    })
  );

  // Course PDF Attachments (Upload/Delete: Supervisor ONLY; View/Download: Any Authenticated User)
  app.post(
    '/api/portal/courses/:id/pdfs',
    requireSupervisor,
    express.raw({ type: 'application/pdf', limit: '15mb' }),
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const courseId = req.params.id;
      const portal = await readPortalStore();
      const course = portal.courses.find((c) => c.id === courseId);
      if (!course) {
        res.status(404).json({ error: 'المادة الدراسية غير موجودة.' });
        return;
      }

      const buffer = req.body;
      if (!Buffer.isBuffer(buffer) || buffer.length < 5) {
        res.status(400).json({ error: 'يرجى رفع ملف PDF صالح.' });
        return;
      }
      if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({ error: 'الملف المرفوع ليس بصيغة PDF صالحة.' });
        return;
      }

      const rawHeaderName =
        typeof req.headers['x-file-name'] === 'string' ? req.headers['x-file-name'] : '';
      let decodedName = 'document.pdf';
      try {
        decodedName = rawHeaderName ? decodeURIComponent(rawHeaderName) : 'document.pdf';
      } catch {
        decodedName = 'document.pdf';
      }
      const cleanName =
        path
          .basename(decodedName)
          .replace(/[\u0000-\u001f\u007f]/g, '')
          .trim()
          .slice(0, 120) || 'document.pdf';

      const pdfId = `pdf-${crypto.randomUUID()}`;
      const targetPath = resolvePdfFilePath(pdfId);
      if (!targetPath) {
        res.status(500).json({ error: 'تعذر حفظ الملف على الخادم.' });
        return;
      }

      ensureStoreDir();
      fs.writeFileSync(targetPath, buffer);

      const attachment: CoursePdfAttachment = {
        id: pdfId,
        name: cleanName,
        size: buffer.length,
        addedAt: new Date().toISOString(),
      };

      course.pdfAttachments = [...(course.pdfAttachments || []), attachment];
      await writePortalStore(portal);

      res.status(201).json({ attachment });
    })
  );

  app.delete(
    '/api/portal/courses/:courseId/pdfs/:pdfId',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { courseId, pdfId } = req.params;
      if (!SAFE_PDF_ID_RE.test(pdfId)) {
        res.status(400).json({ error: 'معرّف الملف غير صالح.' });
        return;
      }
      const portal = await readPortalStore();
      const course = portal.courses.find((c) => c.id === courseId);
      if (!course) {
        res.status(404).json({ error: 'المادة الدراسية غير موجودة.' });
        return;
      }
      const before = (course.pdfAttachments || []).length;
      course.pdfAttachments = (course.pdfAttachments || []).filter((att) => att.id !== pdfId);
      if (course.pdfAttachments.length === before) {
        res.status(404).json({ error: 'الملف غير موجود.' });
        return;
      }
      await writePortalStore(portal);
      deletePdfFileQuietly(pdfId);
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/portal/pdfs/:pdfId',
    requireAuth,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { pdfId } = req.params;
      const targetPath = resolvePdfFilePath(pdfId);
      if (!targetPath) {
        res.status(400).json({ error: 'معرّف الملف غير صالح.' });
        return;
      }

      const portal = await readPortalStore();
      const existsInCourse = portal.courses.some((c) =>
        (c.pdfAttachments || []).some((att) => att.id === pdfId)
      );
      if (!existsInCourse || !fs.existsSync(targetPath)) {
        res.status(404).json({ error: 'لم يتم العثور على ملف PDF المطلوب.' });
        return;
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.sendFile(targetPath);
    })
  );

  // Course Image Attachments (Upload/Delete: Supervisor ONLY; View/Download: Any Authenticated User)
  app.post(
    '/api/portal/courses/:id/images',
    requireSupervisor,
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
      limit: '10mb',
    }),
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const courseId = req.params.id;
      const portal = await readPortalStore();
      const course = portal.courses.find((c) => c.id === courseId);
      if (!course) {
        res.status(404).json({ error: 'المادة الدراسية غير موجودة.' });
        return;
      }

      const buffer = req.body;
      if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
        res.status(400).json({ error: 'يرجى رفع صورة صالحة بصيغة PNG أو JPEG أو WebP.' });
        return;
      }

      const detectedMime = detectImageMime(buffer);
      if (!detectedMime) {
        res.status(400).json({
          error: 'صيغة الصورة غير مدعومة. الصيغ المسموحة هي PNG وJPEG وWebP فقط.',
        });
        return;
      }

      const rawHeaderName =
        typeof req.headers['x-file-name'] === 'string' ? req.headers['x-file-name'] : '';
      const defaultExt = IMAGE_EXT_MAP[detectedMime];
      let decodedName = `image${defaultExt}`;
      try {
        decodedName = rawHeaderName ? decodeURIComponent(rawHeaderName) : `image${defaultExt}`;
      } catch {
        decodedName = `image${defaultExt}`;
      }
      const cleanName =
        path
          .basename(decodedName)
          .replace(/[\u0000-\u001f\u007f]/g, '')
          .trim()
          .slice(0, 120) || `image${defaultExt}`;

      const imageId = `img-${crypto.randomUUID()}`;
      const targetPath = resolveImageFilePath(imageId, detectedMime);
      if (!targetPath) {
        res.status(500).json({ error: 'تعذر حفظ الصورة على الخادم.' });
        return;
      }

      ensureStoreDir();
      fs.writeFileSync(targetPath, buffer);

      const attachment: CourseImageAttachment = {
        id: imageId,
        name: cleanName,
        mimeType: detectedMime,
        size: buffer.length,
        addedAt: new Date().toISOString(),
      };

      course.imageAttachments = [...(course.imageAttachments || []), attachment];
      await writePortalStore(portal);

      res.status(201).json({ attachment });
    })
  );

  app.delete(
    '/api/portal/courses/:courseId/images/:imageId',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { courseId, imageId } = req.params;
      if (!SAFE_IMAGE_ID_RE.test(imageId)) {
        res.status(400).json({ error: 'معرّف الصورة غير صالح.' });
        return;
      }
      const portal = await readPortalStore();
      const course = portal.courses.find((c) => c.id === courseId);
      if (!course) {
        res.status(404).json({ error: 'المادة الدراسية غير موجودة.' });
        return;
      }
      const existing = (course.imageAttachments || []).find((att) => att.id === imageId);
      if (!existing) {
        res.status(404).json({ error: 'الصورة غير موجودة.' });
        return;
      }
      course.imageAttachments = (course.imageAttachments || []).filter(
        (att) => att.id !== imageId
      );
      await writePortalStore(portal);
      deleteImageFileQuietly(imageId, existing.mimeType);
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/portal/images/:imageId',
    requireAuth,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { imageId } = req.params;
      if (!SAFE_IMAGE_ID_RE.test(imageId)) {
        res.status(400).json({ error: 'معرّف الصورة غير صالح.' });
        return;
      }

      const portal = await readPortalStore();
      let matchedAttachment: CourseImageAttachment | undefined;
      for (const course of portal.courses) {
        matchedAttachment = (course.imageAttachments || []).find((att) => att.id === imageId);
        if (matchedAttachment) break;
      }
      if (!matchedAttachment || !isAllowedImageMime(matchedAttachment.mimeType)) {
        res.status(404).json({ error: 'لم يتم العثور على الصورة المطلوبة.' });
        return;
      }

      const targetPath = resolveImageFilePath(matchedAttachment.id, matchedAttachment.mimeType);
      if (!targetPath || !fs.existsSync(targetPath)) {
        res.status(404).json({ error: 'لم يتم العثور على الصورة المطلوبة.' });
        return;
      }

      res.setHeader('Content-Type', matchedAttachment.mimeType);
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.sendFile(targetPath);
    })
  );

  // Weekly Schedule (Supervisor only)
  app.post(
    '/api/portal/schedule',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const slotData = sanitizeScheduleInput(req.body);
      if (!slotData) {
        res.status(400).json({ error: 'بيانات حصة الجدول الأسبوعي غير صالحة.' });
        return;
      }
      const portal = await readPortalStore();
      const newSlot: WeeklyScheduleRecord = {
        ...slotData,
        id: `sch-${crypto.randomUUID().slice(0, 8)}`,
      };
      portal.weeklySchedule.push(newSlot);
      await writePortalStore(portal);
      res.status(201).json({ slot: newSlot });
    })
  );

  app.put(
    '/api/portal/schedule/:id',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const slotData = sanitizeScheduleInput(req.body);
      if (!slotData) {
        res.status(400).json({ error: 'بيانات حصة الجدول الأسبوعي غير صالحة.' });
        return;
      }
      const portal = await readPortalStore();
      const idx = portal.weeklySchedule.findIndex((s) => s.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'الحصة غير موجودة في الجدول.' });
        return;
      }
      const updated: WeeklyScheduleRecord = { ...slotData, id: req.params.id };
      portal.weeklySchedule[idx] = updated;
      await writePortalStore(portal);
      res.json({ slot: updated });
    })
  );

  app.delete(
    '/api/portal/schedule/:id',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const portal = await readPortalStore();
      const before = portal.weeklySchedule.length;
      portal.weeklySchedule = portal.weeklySchedule.filter((s) => s.id !== req.params.id);
      if (portal.weeklySchedule.length === before) {
        res.status(404).json({ error: 'الحصة غير موجودة في الجدول.' });
        return;
      }
      await writePortalStore(portal);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/portal/schedule/restore',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { item?: unknown; index?: unknown } | undefined;
      const itemRaw = body?.item as Record<string, unknown> | undefined;
      const slotData = sanitizeScheduleInput(itemRaw);
      if (!slotData) {
        res.status(400).json({ error: 'بيانات استعادة الحصة غير صالحة.' });
        return;
      }
      const id =
        typeof itemRaw?.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(itemRaw.id)
          ? itemRaw.id
          : `sch-${crypto.randomUUID().slice(0, 8)}`;
      const portal = await readPortalStore();
      if (!portal.weeklySchedule.some((s) => s.id === id)) {
        const idxRaw = Number(body?.index);
        const insertAt = Number.isFinite(idxRaw)
          ? Math.max(0, Math.min(portal.weeklySchedule.length, Math.round(idxRaw)))
          : portal.weeklySchedule.length;
        portal.weeklySchedule.splice(insertAt, 0, { ...slotData, id });
        await writePortalStore(portal);
      }
      res.json({ weeklySchedule: portal.weeklySchedule });
    })
  );

  app.post(
    '/api/portal/schedule/reset',
    requireSupervisor,
    portalRoute(async (_req: AuthenticatedRequest, res: Response) => {
      const portal = await readPortalStore();
      const seed = loadSeedData();
      portal.weeklySchedule = seed.weeklySchedule;
      await writePortalStore(portal);
      res.json({ weeklySchedule: portal.weeklySchedule });
    })
  );

  // Exam Schedules (Supervisor only)
  app.post('/api/portal/exams', requireSupervisor, portalRoute(async (req, res) => {
    const examData = sanitizeExamInput(req.body);
    if (!examData) {
      res.status(400).json({ error: 'بيانات الاختبار غير صالحة.' });
      return;
    }
    const portal = await readPortalStore();
    const newExam: ExamScheduleRecord = {
      ...examData,
      id: `ex-${crypto.randomUUID().slice(0, 8)}`,
    };
    portal.examSchedule.push(newExam);
    await writePortalStore(portal);
    res.status(201).json({ exam: newExam });
  }));

  app.put(
    '/api/portal/exams/:id',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const examData = sanitizeExamInput(req.body);
      if (!examData) {
        res.status(400).json({ error: 'بيانات الاختبار غير صالحة.' });
        return;
      }
      const portal = await readPortalStore();
      const idx = portal.examSchedule.findIndex((ex) => ex.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'الاختبار غير موجود.' });
        return;
      }
      const updated: ExamScheduleRecord = { ...examData, id: req.params.id };
      portal.examSchedule[idx] = updated;
      await writePortalStore(portal);
      res.json({ exam: updated });
    })
  );

  app.delete(
    '/api/portal/exams/:id',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const portal = await readPortalStore();
      const before = portal.examSchedule.length;
      portal.examSchedule = portal.examSchedule.filter((ex) => ex.id !== req.params.id);
      if (portal.examSchedule.length === before) {
        res.status(404).json({ error: 'الاختبار غير موجود.' });
        return;
      }
      await writePortalStore(portal);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/portal/exams/restore',
    requireSupervisor,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { item?: unknown; index?: unknown } | undefined;
      const itemRaw = body?.item as Record<string, unknown> | undefined;
      const examData = sanitizeExamInput(itemRaw);
      if (!examData) {
        res.status(400).json({ error: 'بيانات استعادة الاختبار غير صالحة.' });
        return;
      }
      const id =
        typeof itemRaw?.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(itemRaw.id)
          ? itemRaw.id
          : `ex-${crypto.randomUUID().slice(0, 8)}`;
      const portal = await readPortalStore();
      if (!portal.examSchedule.some((ex) => ex.id === id)) {
        const idxRaw = Number(body?.index);
        const insertAt = Number.isFinite(idxRaw)
          ? Math.max(0, Math.min(portal.examSchedule.length, Math.round(idxRaw)))
          : portal.examSchedule.length;
        portal.examSchedule.splice(insertAt, 0, { ...examData, id });
        await writePortalStore(portal);
      }
      res.json({ examSchedule: portal.examSchedule });
    })
  );

  app.post(
    '/api/portal/exams/reset',
    requireSupervisor,
    portalRoute(async (_req: AuthenticatedRequest, res: Response) => {
      const portal = await readPortalStore();
      const seed = loadSeedData();
      portal.examSchedule = seed.examSchedule;
      await writePortalStore(portal);
      res.json({ examSchedule: portal.examSchedule });
    })
  );

  // Student-only Personal Notes & Study Progress
  app.put(
    '/api/student/progress/:courseId',
    requireStudent,
    portalRoute(async (req: AuthenticatedRequest, res: Response) => {
      const studentId = req.authUser!.sub;
      const courseId = req.params.courseId;
      const portal = await readPortalStore();
      if (!portal.courses.some((c) => c.id === courseId)) {
        res.status(404).json({ error: 'المادة الدراسية غير موجودة.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const progressStore = readProgressStore();
      if (!progressStore[studentId]) {
        progressStore[studentId] = {};
      }
      const existing = progressStore[studentId][courseId] || {};
      const next: StudentCourseProgress = { ...existing };

      if (
        body.status === 'pending' ||
        body.status === 'in_progress' ||
        body.status === 'completed'
      ) {
        next.status = body.status;
      }
      if (typeof body.progress === 'number' && Number.isFinite(body.progress)) {
        next.progress = Math.max(0, Math.min(100, Math.round(body.progress)));
      }
      if (Array.isArray(body.completedSyllabusIds)) {
        next.completedSyllabusIds = body.completedSyllabusIds
          .filter((id): id is string => typeof id === 'string')
          .slice(0, 100);
      }
      if (body.gradePoints === null) {
        next.gradePoints = null;
      } else if (typeof body.gradePoints === 'number' && Number.isFinite(body.gradePoints)) {
        next.gradePoints = Math.max(0, Math.min(4, body.gradePoints));
      }
      if (typeof body.notes === 'string') {
        next.notes = body.notes.slice(0, 20000);
      }

      progressStore[studentId][courseId] = next;
      writeProgressStore(progressStore);
      res.json({ ok: true, progress: next });
    })
  );

  // --- Supabase Server Integration Routes (@supabase/server) ---
  app.get(
    '/api/supabase/status',
    requireSupervisor,
    (_req: AuthenticatedRequest, res: Response) => {
      res.json(getSupabaseHealth());
    }
  );

  app.get(
    '/api/supabase/me',
    requireSupabaseUser,
    (req: SupabaseAuthenticatedRequest, res: Response) => {
      const claims = req.supabaseAuth?.userClaims;
      res.json({
        user: {
          id: claims?.id || null,
          email: claims?.email || null,
          role: claims?.role || null,
        },
      });
    }
  );

  app.post(
    '/api/supabase/sync',
    requireSupervisor,
    async (_req: AuthenticatedRequest, res: Response) => {
      const supabaseAdmin = getSupabaseAdmin();
      if (!supabaseAdmin) {
        res.status(503).json({
          error:
            'يرجى ضبط SUPABASE_URL و SUPABASE_SECRET_KEY في إعدادات الأسرار (Secrets) أولاً.',
        });
        return;
      }

      let portal: PortalStore;
      try {
        portal = await readPortalStore();
      } catch (error) {
        console.error('Supabase portal snapshot read failed:', error);
        res.status(503).json({
          error: 'تعذر قراءة بيانات المواد من Supabase. تحقق من الإعدادات وتشغيل ترحيل قاعدة البيانات.',
        });
        return;
      }
      const { error } = await supabaseAdmin.from('portal_snapshots').insert({
        snapshot_id: `snap-${crypto.randomUUID().slice(0, 8)}`,
        courses_count: portal.courses.length,
        schedule_count: portal.weeklySchedule.length,
        exams_count: portal.examSchedule.length,
        payload: portal,
      });

      if (error) {
        res.status(502).json({
          error: 'تعذر مزامنة البيانات مع Supabase. تأكد من وجود جدول portal_snapshots وصلاحية المفتاح السري.',
        });
        return;
      }

      res.json({ ok: true });
    }
  );

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'مسار API غير موجود.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

export const appPromise = createApp();

if (!process.env.VERCEL) {
  appPromise
    .then((app) => {
      const port = Number(process.env.PORT) || 3000;
      app.listen(port, '0.0.0.0', () => {
        console.log(`Server listening on http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
