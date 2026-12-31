alter table public.adsense_approved_sites
  drop constraint if exists adsense_approved_sites_approval_status_check;

alter table public.adsense_approved_sites
  add constraint adsense_approved_sites_approval_status_check
  check (approval_status in ('ready', 'getting_ready', 'requires_review', 'needs_attention', 'not_found'));

alter table public.adsense_approved_sites
  add column if not exists source text not null default 'manual'
    check (source in ('manual', 'google')),
  add column if not exists google_site_name text,
  add column if not exists last_synced_at timestamptz;

create table if not exists public.adsense_google_credentials (
  id integer primary key check (id = 1),
  refresh_token text not null,
  connected_email text not null,
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz
);

alter table public.adsense_google_credentials enable row level security;
revoke all on public.adsense_google_credentials from public, anon, authenticated;
grant all on public.adsense_google_credentials to service_role;

create table if not exists public.adsense_oauth_states (
  state_hash text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.adsense_oauth_states enable row level security;
revoke all on public.adsense_oauth_states from public, anon, authenticated;
grant all on public.adsense_oauth_states to service_role;

create or replace function public.sync_adsense_sites(p_sites jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_synced_at timestamptz := now();
  v_site_count integer;
begin
  if jsonb_typeof(p_sites) <> 'array' then
    raise exception 'AdSense sites must be provided as an array.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_sites) as item(site)
    where item.site->>'approval_status' not in ('ready', 'getting_ready', 'requires_review', 'needs_attention')
      or item.site->>'website_url' !~* '^https://[^[:space:]]+$'
      or coalesce(item.site->>'google_site_name', '') = ''
  ) then
    raise exception 'AdSense site data contains an invalid domain or status.';
  end if;

  insert into public.adsense_approved_sites (
    website_url,
    approval_status,
    verified_at,
    source,
    google_site_name,
    last_synced_at,
    updated_at
  )
  select distinct on (site->>'website_url')
    site->>'website_url',
    site->>'approval_status',
    case when site->>'approval_status' = 'ready' then v_synced_at::date else null end,
    'google',
    site->>'google_site_name',
    v_synced_at,
    v_synced_at
  from jsonb_array_elements(p_sites) as item(site)
  order by site->>'website_url', site->>'google_site_name'
  on conflict (website_url) do update set
    approval_status = excluded.approval_status,
    verified_at = excluded.verified_at,
    source = 'google',
    google_site_name = excluded.google_site_name,
    last_synced_at = v_synced_at,
    updated_at = v_synced_at;

  update public.adsense_approved_sites
  set approval_status = 'not_found',
      verified_at = null,
      last_synced_at = v_synced_at,
      updated_at = v_synced_at
  where source = 'google'
    and google_site_name not in (
      select site->>'google_site_name'
      from jsonb_array_elements(p_sites) as item(site)
    );

  select count(*) into v_site_count
  from jsonb_array_elements(p_sites);

  update public.adsense_google_credentials
  set last_synced_at = v_synced_at
  where id = 1;

  return v_site_count;
end;
$$;

revoke all on function public.sync_adsense_sites(jsonb) from public, anon, authenticated;
grant execute on function public.sync_adsense_sites(jsonb) to service_role;
