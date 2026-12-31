create table if not exists public.adsense_approved_sites (
  id uuid primary key default gen_random_uuid(),
  website_url text not null unique
    check (website_url ~* '^https?://[^[:space:]]+$'),
  approval_status text not null
    check (approval_status in ('ready', 'getting_ready', 'requires_review', 'needs_attention')),
  verified_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint adsense_ready_sites_require_verification
    check (approval_status <> 'ready' or verified_at is not null)
);

alter table public.adsense_approved_sites enable row level security;
revoke all on public.adsense_approved_sites from public, anon, authenticated;
grant select, insert, update, delete on public.adsense_approved_sites to authenticated;

drop policy if exists "Portfolio admins can manage AdSense sites" on public.adsense_approved_sites;
create policy "Portfolio admins can manage AdSense sites"
  on public.adsense_approved_sites for all
  to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

create or replace function public.get_adsense_ready_site_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)
  from public.adsense_approved_sites
  where approval_status = 'ready'
    and verified_at is not null;
$$;

revoke all on function public.get_adsense_ready_site_count() from public;
grant execute on function public.get_adsense_ready_site_count() to anon, authenticated;
