create table if not exists public.portfolio_settings (
  id integer primary key check (id = 1),
  contact_email text not null
    check (char_length(contact_email) <= 254 and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  updated_at timestamptz not null default now()
);

insert into public.portfolio_settings (id, contact_email)
values (1, 'haseebahmadkharal7@gmail.com')
on conflict (id) do nothing;

alter table public.portfolio_settings enable row level security;
revoke all on public.portfolio_settings from public;
grant select on public.portfolio_settings to anon, authenticated;
grant update on public.portfolio_settings to authenticated;

drop policy if exists "Public can read portfolio contact email" on public.portfolio_settings;
create policy "Public can read portfolio contact email"
  on public.portfolio_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Portfolio admins can update contact email" on public.portfolio_settings;
create policy "Portfolio admins can update contact email"
  on public.portfolio_settings for update
  to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());
