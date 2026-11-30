-- =============================================================
-- Shop settings: one row of business values Abigail edits in the
-- admin panel (pickup discount, WhatsApp number, contact channels).
-- =============================================================

create table public.shop_settings (
  -- Always true: the primary key plus this check allow exactly one row.
  id                    boolean primary key default true check (id),
  pickup_discount_pence integer not null default 0 check (pickup_discount_pence >= 0),
  -- International format, digits only, e.g. 447700900123.
  whatsapp_number       text check (whatsapp_number ~ '^[1-9][0-9]{7,14}$'),
  -- Handles without the @.
  instagram_handle      text check (instagram_handle ~ '^[A-Za-z0-9._]{1,30}$'),
  tiktok_handle         text check (tiktok_handle ~ '^[A-Za-z0-9._]{2,24}$'),
  contact_email         text check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  updated_at            timestamptz not null default now()
);

insert into public.shop_settings (id) values (true);

create trigger shop_settings_set_updated_at before update on public.shop_settings
  for each row execute function public.set_updated_at();

alter table public.shop_settings enable row level security;

-- Visitors read it (contact details, pickup discount at checkout).
-- Admins can change values but nobody can add or remove the row.
grant select on public.shop_settings to anon, authenticated;
grant update on public.shop_settings to authenticated;

create policy "Anyone can read shop settings"
  on public.shop_settings for select
  to anon, authenticated
  using (true);

create policy "Admins can update shop settings"
  on public.shop_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
