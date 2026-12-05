create table if not exists public.portal_store (
  id text primary key check (id = 'current'),
  payload jsonb not null,
  updated_at timestamp(3) not null default current_timestamp
);

alter table public.portal_store enable row level security;
