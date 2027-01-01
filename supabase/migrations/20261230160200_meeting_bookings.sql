create table if not exists public.meeting_settings (
  id integer primary key check (id = 1),
  enabled boolean not null default false,
  timezone text not null default 'Asia/Karachi',
  weekdays integer[] not null default array[1, 2, 3, 4, 5],
  opening_time time not null default '09:00',
  closing_time time not null default '17:00',
  slot_minutes integer not null default 30
    check (slot_minutes between 15 and 120),
  updated_at timestamptz not null default now()
);

insert into public.meeting_settings
  (id, enabled, timezone, weekdays, opening_time, closing_time, slot_minutes)
values
  (1, false, 'Asia/Karachi', array[1, 2, 3, 4, 5], '09:00', '17:00', 30)
on conflict (id) do nothing;

alter table public.meeting_settings enable row level security;
revoke all on public.meeting_settings from public;
grant select on public.meeting_settings to anon, authenticated;
grant update on public.meeting_settings to authenticated;
grant select on public.meeting_settings to service_role;

drop policy if exists "Meeting schedule is public" on public.meeting_settings;
create policy "Meeting schedule is public"
  on public.meeting_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can update meeting schedule" on public.meeting_settings;
create policy "Admins can update meeting schedule"
  on public.meeting_settings for update
  to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

create table if not exists public.meeting_bookings (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) <= 254),
  service text not null check (char_length(service) between 2 and 100),
  project_summary text not null check (char_length(project_summary) between 5 and 1500),
  start_at timestamptz not null,
  end_at timestamptz not null check (end_at > start_at),
  timezone text not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirming', 'confirmed', 'declined', 'completed')),
  google_event_id text unique,
  meeting_url text,
  admin_notification_status text not null default 'pending'
    check (admin_notification_status in ('pending', 'sent', 'failed')),
  admin_notification_error text,
  client_confirmation_status text not null default 'pending'
    check (client_confirmation_status in ('pending', 'sent', 'failed')),
  client_confirmation_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists meeting_bookings_active_start_idx
  on public.meeting_bookings (start_at)
  where status in ('pending', 'confirming', 'confirmed');

create index if not exists meeting_bookings_start_at_idx
  on public.meeting_bookings (start_at);

alter table public.meeting_bookings enable row level security;
revoke all on public.meeting_bookings from public, anon, authenticated;
grant select on public.meeting_bookings to authenticated;
grant select, insert, update, delete on public.meeting_bookings to service_role;

drop policy if exists "Admins can view meeting bookings" on public.meeting_bookings;
create policy "Admins can view meeting bookings"
  on public.meeting_bookings for select
  to authenticated
  using (public.is_portfolio_admin());

drop policy if exists "Admins can update meeting bookings" on public.meeting_bookings;
