create extension if not exists pgcrypto;

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  relation text not null,
  country_code text not null default '+90',
  phone_number text not null,
  birthday date,
  preferred_contact text not null default 'Text' check (preferred_contact in ('Call', 'Text', 'WhatsApp', 'Email')),
  priority text not null default 'Medium' check (priority in ('High', 'Medium', 'Low')),
  notes text not null default '',
  last_contacted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  type text not null check (type in ('Call', 'Coffee', 'Text', 'Dinner', 'Video', 'Email')),
  interaction_at timestamptz not null default timezone('utc', now()),
  summary text not null,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  title text not null,
  due_at timestamptz not null,
  note text not null default '',
  status text not null default 'Due' check (status in ('Due', 'Planned', 'Done')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.occasions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  title text not null,
  occasion_date date not null,
  kind text not null check (kind in ('Birthday', 'Anniversary', 'Custom')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists people_user_id_idx on public.people(user_id);
create index if not exists interactions_user_id_idx on public.interactions(user_id);
create index if not exists interactions_person_id_idx on public.interactions(person_id);
create index if not exists follow_ups_user_id_idx on public.follow_ups(user_id);
create index if not exists follow_ups_person_id_idx on public.follow_ups(person_id);
create index if not exists follow_ups_due_at_idx on public.follow_ups(due_at);
create index if not exists occasions_user_id_idx on public.occasions(user_id);
create index if not exists occasions_person_id_idx on public.occasions(person_id);
create index if not exists occasions_date_idx on public.occasions(occasion_date);

drop trigger if exists people_set_updated_at on public.people;
create trigger people_set_updated_at
before update on public.people
for each row
execute function public.handle_updated_at();

drop trigger if exists interactions_set_updated_at on public.interactions;
create trigger interactions_set_updated_at
before update on public.interactions
for each row
execute function public.handle_updated_at();

drop trigger if exists follow_ups_set_updated_at on public.follow_ups;
create trigger follow_ups_set_updated_at
before update on public.follow_ups
for each row
execute function public.handle_updated_at();

drop trigger if exists occasions_set_updated_at on public.occasions;
create trigger occasions_set_updated_at
before update on public.occasions
for each row
execute function public.handle_updated_at();

alter table public.people enable row level security;
alter table public.interactions enable row level security;
alter table public.follow_ups enable row level security;
alter table public.occasions enable row level security;

drop policy if exists "Users can view their own people" on public.people;
drop policy if exists "Users can insert their own people" on public.people;
drop policy if exists "Users can update their own people" on public.people;
drop policy if exists "Users can delete their own people" on public.people;

create policy "Users can view their own people"
on public.people
for select
using (auth.uid() = user_id);

create policy "Users can insert their own people"
on public.people
for insert
with check (auth.uid() = user_id);

create policy "Users can update their own people"
on public.people
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own people"
on public.people
for delete
using (auth.uid() = user_id);

drop policy if exists "Users can view their own interactions" on public.interactions;
drop policy if exists "Users can insert their own interactions" on public.interactions;
drop policy if exists "Users can update their own interactions" on public.interactions;
drop policy if exists "Users can delete their own interactions" on public.interactions;

create policy "Users can view their own interactions"
on public.interactions
for select
using (auth.uid() = user_id);

create policy "Users can insert their own interactions"
on public.interactions
for insert
with check (auth.uid() = user_id);

create policy "Users can update their own interactions"
on public.interactions
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own interactions"
on public.interactions
for delete
using (auth.uid() = user_id);

drop policy if exists "Users can view their own follow_ups" on public.follow_ups;
drop policy if exists "Users can insert their own follow_ups" on public.follow_ups;
drop policy if exists "Users can update their own follow_ups" on public.follow_ups;
drop policy if exists "Users can delete their own follow_ups" on public.follow_ups;

create policy "Users can view their own follow_ups"
on public.follow_ups
for select
using (auth.uid() = user_id);

create policy "Users can insert their own follow_ups"
on public.follow_ups
for insert
with check (auth.uid() = user_id);

create policy "Users can update their own follow_ups"
on public.follow_ups
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own follow_ups"
on public.follow_ups
for delete
using (auth.uid() = user_id);

drop policy if exists "Users can view their own occasions" on public.occasions;
drop policy if exists "Users can insert their own occasions" on public.occasions;
drop policy if exists "Users can update their own occasions" on public.occasions;
drop policy if exists "Users can delete their own occasions" on public.occasions;

create policy "Users can view their own occasions"
on public.occasions
for select
using (auth.uid() = user_id);

create policy "Users can insert their own occasions"
on public.occasions
for insert
with check (auth.uid() = user_id);

create policy "Users can update their own occasions"
on public.occasions
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own occasions"
on public.occasions
for delete
using (auth.uid() = user_id);
