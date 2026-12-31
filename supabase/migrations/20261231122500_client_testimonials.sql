create table if not exists public.client_testimonials (
  id uuid primary key default gen_random_uuid(),
  testimonial text not null
    check (length(btrim(testimonial)) between 1 and 1200),
  client_name text not null
    check (length(btrim(client_name)) between 1 and 100),
  client_title text
    check (client_title is null or length(btrim(client_title)) <= 100),
  company_name text
    check (company_name is null or length(btrim(company_name)) <= 100),
  project_name text
    check (project_name is null or length(btrim(project_name)) <= 120),
  permission_confirmed boolean not null default false,
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint published_testimonials_require_permission
    check (not published or (permission_confirmed and published_at is not null))
);

alter table public.client_testimonials enable row level security;
revoke all on public.client_testimonials from public, anon, authenticated;
grant select on public.client_testimonials to anon, authenticated;
grant insert, update, delete on public.client_testimonials to authenticated;

drop policy if exists "Anyone can view published client feedback" on public.client_testimonials;
create policy "Anyone can view published client feedback"
  on public.client_testimonials for select
  to anon, authenticated
  using (published and permission_confirmed);

drop policy if exists "Portfolio admins can view all client feedback" on public.client_testimonials;
create policy "Portfolio admins can view all client feedback"
  on public.client_testimonials for select
  to authenticated
  using (public.is_portfolio_admin());

drop policy if exists "Portfolio admins can manage client feedback" on public.client_testimonials;
create policy "Portfolio admins can manage client feedback"
  on public.client_testimonials for all
  to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());
