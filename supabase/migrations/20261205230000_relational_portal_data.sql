create table if not exists public.courses (
  id text primary key,
  code varchar(32) not null unique,
  title text not null,
  english_title text not null,
  category text not null,
  year integer not null,
  semester integer not null,
  credits integer not null,
  status text not null default 'pending',
  progress integer not null default 0,
  description text not null default '',
  prerequisite text,
  room_number text,
  lab_location text,
  tools text[] not null default '{}',
  syllabus jsonb not null default '[]'::jsonb,
  notes text,
  grade_points double precision,
  is_custom boolean not null default false,
  pdf_attachments jsonb not null default '[]'::jsonb,
  image_attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.courses
  add column if not exists pdf_attachments jsonb not null default '[]'::jsonb,
  add column if not exists image_attachments jsonb not null default '[]'::jsonb;

create table if not exists public.weekly_schedule (
  id text primary key,
  course_id text,
  course_code varchar(32) not null,
  course_title text not null,
  category text not null,
  day text not null,
  start_time varchar(5) not null,
  end_time varchar(5) not null,
  location text,
  instructor_or_note text
);

create table if not exists public.exam_schedule (
  id text primary key,
  period text not null,
  course_id text,
  course_code varchar(32) not null,
  course_title text not null,
  category text not null,
  exam_date date not null,
  start_time varchar(5) not null,
  end_time varchar(5) not null,
  location text,
  seat_or_group text
);

create table if not exists public.portal_metadata (
  id text primary key check (id = 'current'),
  initialized boolean not null default false
);

alter table public.courses enable row level security;
alter table public.weekly_schedule enable row level security;
alter table public.exam_schedule enable row level security;
alter table public.portal_metadata enable row level security;
