create table if not exists public.client_orders (
  id uuid primary key default gen_random_uuid(),
  client_name text not null
    check (length(btrim(client_name)) between 1 and 100),
  client_email text not null
    check (client_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  project_name text not null
    check (length(btrim(project_name)) between 1 and 120),
  handover_at timestamptz,
  feedback_request_state text not null default 'not_sent'
    check (feedback_request_state in ('not_sent', 'sending', 'sent', 'failed', 'unknown')),
  feedback_request_error text,
  feedback_token_hash text unique
    check (feedback_token_hash is null or feedback_token_hash ~ '^[0-9a-f]{64}$'),
  feedback_token_expires_at timestamptz,
  feedback_requested_at timestamptz,
  feedback_received_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_order_feedback_token_pair
    check ((feedback_token_hash is null) = (feedback_token_expires_at is null))
);

alter table public.client_testimonials
  add column if not exists client_order_id uuid
  references public.client_orders(id) on delete set null;

create unique index if not exists client_testimonials_client_order_id_uidx
  on public.client_testimonials(client_order_id)
  where client_order_id is not null;

create index if not exists client_orders_created_at_idx
  on public.client_orders(created_at desc);

alter table public.client_orders enable row level security;
revoke all on public.client_orders from public, anon, authenticated;
grant select, insert, update, delete on public.client_orders to authenticated;

drop policy if exists "Portfolio admins can manage client orders" on public.client_orders;
create policy "Portfolio admins can manage client orders"
  on public.client_orders for all
  to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

create or replace function public.submit_client_feedback(
  p_feedback_token_hash text,
  p_testimonial text,
  p_permission_confirmed boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  matched_order public.client_orders%rowtype;
begin
  if p_feedback_token_hash is null
    or p_feedback_token_hash !~ '^[0-9a-f]{64}$'
    or p_testimonial is null
    or length(btrim(p_testimonial)) not between 10 and 1200
    or p_permission_confirmed is null
  then
    raise exception using errcode = '22023', message = 'Invalid feedback submission.';
  end if;

  select *
    into matched_order
    from public.client_orders
    where feedback_token_hash = p_feedback_token_hash
      and feedback_token_expires_at > now()
      and feedback_received_at is null
      and handover_at is not null
    for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'Feedback link is invalid, expired, or already used.';
  end if;

  insert into public.client_testimonials (
    testimonial,
    client_name,
    project_name,
    permission_confirmed,
    published,
    published_at,
    client_order_id
  )
  values (
    btrim(p_testimonial),
    matched_order.client_name,
    matched_order.project_name,
    p_permission_confirmed,
    false,
    null,
    matched_order.id
  );

  update public.client_orders
    set feedback_received_at = now(),
        feedback_token_hash = null,
        feedback_token_expires_at = null,
        feedback_request_error = null,
        updated_at = now()
    where id = matched_order.id;
end;
$$;

revoke all on function public.submit_client_feedback(text, text, boolean) from public, anon, authenticated;
grant execute on function public.submit_client_feedback(text, text, boolean) to service_role;
