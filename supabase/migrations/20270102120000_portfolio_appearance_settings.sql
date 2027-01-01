alter table public.portfolio_settings
  add column if not exists theme_key text not null default 'violet'
    check (theme_key in ('violet', 'ocean', 'emerald', 'sunset')),
  add column if not exists hero_image_url text not null default 'assets/profile/haseeb-linkedin.png'
    check (char_length(hero_image_url) between 1 and 2048);
