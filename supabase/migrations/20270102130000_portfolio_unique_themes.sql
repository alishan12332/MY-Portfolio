alter table public.portfolio_settings
  drop constraint if exists portfolio_settings_theme_key_check;

alter table public.portfolio_settings
  add constraint portfolio_settings_theme_key_check
    check (theme_key in (
      'violet',
      'ocean',
      'emerald',
      'sunset',
      'aurora',
      'cyberpunk',
      'sakura',
      'midnight'
    ));
