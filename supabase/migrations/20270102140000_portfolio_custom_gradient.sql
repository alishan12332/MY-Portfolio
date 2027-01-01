alter table public.portfolio_settings
  add column if not exists gradient_colors text[];

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.portfolio_settings'::regclass
      and conname = 'portfolio_settings_gradient_colors_check'
  ) then
    alter table public.portfolio_settings
      add constraint portfolio_settings_gradient_colors_check
      check (
        gradient_colors is null
        or (
          array_ndims(gradient_colors) = 1
          and cardinality(gradient_colors) between 2 and 3
          and array_position(gradient_colors, null::text) is null
          and array_to_string(gradient_colors, ',') ~ '^#[[:xdigit:]]{6}(,#[[:xdigit:]]{6}){1,2}$'
        )
      );
  end if;
end
$$;
