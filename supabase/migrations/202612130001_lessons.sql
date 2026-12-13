begin;
create table public.lessons (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  saved_at timestamptz not null default now(),
  primary key (owner_id, id)
);
create index lessons_recent on public.lessons(owner_id, saved_at desc);
alter table public.lessons enable row level security;
revoke all on public.lessons from public, anon, authenticated;
grant select, insert, update, delete on public.lessons to authenticated;
create policy own_lessons on public.lessons for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
commit;
