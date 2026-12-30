create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null
    check (name = btrim(name) and char_length(name) between 2 and 100),
  email text not null
    check (
      email = btrim(email)
      and char_length(email) <= 254
      and email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
    ),
  service text not null
    check (service in (
      'Mobile app development',
      'Web development',
      'Google AdSense readiness',
      'Web or app QA testing',
      'Something else'
    )),
  message text not null
    check (message = btrim(message) and char_length(message) between 5 and 2000),
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'sent', 'failed')),
  email_sent_at timestamptz,
  email_error text,
  created_at timestamptz not null default now()
);

alter table public.contact_requests
  add column if not exists status text not null default 'pending',
  add column if not exists email_sent_at timestamptz,
  add column if not exists email_error text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'contact_requests_status_check'
      and conrelid = 'public.contact_requests'::regclass
  ) then
    alter table public.contact_requests
      add constraint contact_requests_status_check
      check (status in ('pending', 'sending', 'sent', 'failed'));
  end if;
end
$$;

create index if not exists contact_requests_created_at_idx
  on public.contact_requests (created_at desc);

alter table public.contact_requests enable row level security;

revoke all on public.contact_requests from public, anon, authenticated;
grant insert (name, email, service, message) on public.contact_requests to anon, authenticated;
grant select on public.contact_requests to authenticated;
grant select, update, delete on public.contact_requests to service_role;

drop policy if exists "Anyone can submit contact requests" on public.contact_requests;
create policy "Anyone can submit contact requests"
  on public.contact_requests for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Portfolio admins can view contact requests" on public.contact_requests;
create policy "Portfolio admins can view contact requests"
  on public.contact_requests for select
  to authenticated
  using (public.is_portfolio_admin());
