-- 타임트래커용 테이블 및 RLS 정책
-- Supabase 대시보드 > SQL Editor 에서 그대로 실행하세요.

create table if not exists time_tracker_days (
  user_id uuid references auth.users(id) on delete cascade,
  date date not null,
  slots jsonb not null default '[]',
  habit_checks jsonb not null default '{}',
  updated_at timestamptz default now(),
  primary key (user_id, date)
);

create table if not exists time_tracker_weeks (
  user_id uuid references auth.users(id) on delete cascade,
  week_start date not null,
  goals jsonb not null default '["","",""]',
  updated_at timestamptz default now(),
  primary key (user_id, week_start)
);

create table if not exists time_tracker_habits (
  user_id uuid references auth.users(id) on delete cascade primary key,
  habits jsonb not null default '[]',
  updated_at timestamptz default now()
);

alter table time_tracker_days enable row level security;
alter table time_tracker_weeks enable row level security;
alter table time_tracker_habits enable row level security;

-- 본인 데이터만 조회/수정/삭제 가능하도록 제한
create policy "days_owner_all" on time_tracker_days
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "weeks_owner_all" on time_tracker_weeks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "habits_owner_all" on time_tracker_habits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
