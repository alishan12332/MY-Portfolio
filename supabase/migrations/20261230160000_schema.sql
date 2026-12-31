create extension if not exists pgcrypto;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  project_type text not null check (project_type in ('personal', 'company')),
  category text not null check (category in ('web', 'mobile', 'adsense')),
  category_label text,
  company text,
  image_url text,
  image_alt text,
  live_url text,
  store_url text,
  tags text[] not null default '{}',
  status text,
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.portfolio_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.projects enable row level security;
alter table public.portfolio_admins enable row level security;

create or replace function public.is_portfolio_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.portfolio_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_portfolio_admin() from public;
grant execute on function public.is_portfolio_admin() to anon, authenticated;
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;
revoke all on public.portfolio_admins from public, anon, authenticated;

drop policy if exists "Published projects are public" on public.projects;
create policy "Published projects are public"
  on public.projects for select
  to anon, authenticated
  using (published or public.is_portfolio_admin());

drop policy if exists "Portfolio admins can insert projects" on public.projects;
create policy "Portfolio admins can insert projects"
  on public.projects for insert
  to authenticated
  with check (public.is_portfolio_admin());

drop policy if exists "Portfolio admins can update projects" on public.projects;
create policy "Portfolio admins can update projects"
  on public.projects for update
  to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

drop policy if exists "Portfolio admins can delete projects" on public.projects;
create policy "Portfolio admins can delete projects"
  on public.projects for delete
  to authenticated
  using (public.is_portfolio_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-projects', 'portfolio-projects', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Project images are public" on storage.objects;
create policy "Project images are public"
  on storage.objects for select
  to public
  using (bucket_id = 'portfolio-projects');

drop policy if exists "Admins can upload project images" on storage.objects;
create policy "Admins can upload project images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'portfolio-projects' and public.is_portfolio_admin());

drop policy if exists "Admins can update project images" on storage.objects;
create policy "Admins can update project images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'portfolio-projects' and public.is_portfolio_admin())
  with check (bucket_id = 'portfolio-projects' and public.is_portfolio_admin());

drop policy if exists "Admins can delete project images" on storage.objects;
create policy "Admins can delete project images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'portfolio-projects' and public.is_portfolio_admin());

insert into public.projects
  (slug, title, description, project_type, category, category_label, company, image_url, image_alt, live_url, store_url, tags, status, sort_order, published)
values
  ('dawacare', 'Pharmacy Delivery Platform', 'Browse pharmacy essentials, check local availability, and arrange neighbourhood delivery.', 'personal', 'web', 'Healthcare platform', null, 'assets/dawacare-preview.jpg', 'DawaCare medicine delivery website homepage', 'https://online-medicine-delivery-platform-w.vercel.app/', null, array['React', 'Node.js', 'Supabase'], 'Live deployment', 1, true),
  ('noisora', 'Audio Sharing Platform', 'A polished digital experience for discovering, sharing, and enjoying audio content.', 'personal', 'web', 'Mobile & web experience', null, 'assets/noisora/noisora-hero.png', 'Noisora music app hero artwork', 'https://noisora.vercel.app', null, array['JavaScript', 'Responsive UI', 'Web App'], 'Live project', 2, true),
  ('lumaloaf-pos', 'Bakery Point of Sale (POS)', 'A bakery POS demo with a searchable menu, product catalog, and live register order.', 'personal', 'web', 'Point of sale', null, 'assets/pos-five-liard-preview.jpg', 'LumaLoaf bakery point-of-sale menu and register', 'https://pos-five-liard.vercel.app/demo', null, array['JavaScript', 'Inventory', 'Sales'], 'Live POS demo', 3, true),
  ('flowwise-terminal', 'FlowWise Terminal', 'A streamlined employee attendance app for manual and QR code punching, with secure admin controls.', 'company', 'mobile', null, 'NITSEL Pvt Ltd', 'assets/ess/flowwise-app-icon.png', 'FlowWise Terminal app icon', null, 'https://play.google.com/store/apps/details?id=com.essqr', array['React Native', 'Manual Punch', 'QR Punch'], 'Completed', 4, true),
  ('workwise-os', 'WorkWise OS', 'An all-in-one operating system for teams, covering projects, tasks, issues, chat, reports, and analytics.', 'company', 'mobile', null, 'NITSEL Pvt Ltd', 'assets/workwise/workwise-app-icon.png', 'WorkWise OS app icon', null, 'https://play.google.com/store/apps/details?id=com.workwiseos', array['React Native', 'Team Chat', 'Analytics'], 'Completed', 5, true)
on conflict (slug) do update set
  title = excluded.title,
  description = excluded.description,
  project_type = excluded.project_type,
  category = excluded.category,
  category_label = excluded.category_label,
  company = excluded.company,
  image_url = excluded.image_url,
  image_alt = excluded.image_alt,
  live_url = excluded.live_url,
  store_url = excluded.store_url,
  tags = excluded.tags,
  status = excluded.status,
  sort_order = excluded.sort_order,
  published = excluded.published,
  updated_at = now();
