create or replace function public.get_adsense_ready_site_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)
  from public.adsense_approved_sites
  where source = 'google'
    and approval_status = 'ready'
    and verified_at is not null;
$$;

revoke all on function public.get_adsense_ready_site_count() from public;
grant execute on function public.get_adsense_ready_site_count() to anon, authenticated;
