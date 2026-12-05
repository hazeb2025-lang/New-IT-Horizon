create table if not exists public.students (
  id uuid primary key,
  username varchar(32) not null unique,
  display_name varchar(120) not null,
  password_hash text not null,
  salt text not null,
  created_at timestamp(3) not null default current_timestamp,
  updated_at timestamp(3) not null
);

alter table public.students enable row level security;
