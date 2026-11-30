-- =============================================================
-- Returning customers are recognised by phone number, and each
-- order keeps its own copy of the name and email it was placed
-- under. place_order also applies the pickup discount from
-- shop_settings.
-- =============================================================

-- ---------- Phone normalisation (UK default) ----------
-- "07700 900123", "+44 (0)7700 900123", "0044 7700 900123" and
-- "447700900123" all become "+447700900123".
create or replace function public.normalise_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
begin
  if v like '+%' then
    v := '+' || replace(substr(v, 2), '+', '');
  elsif v like '00%' then
    v := '+' || substr(v, 3);
  elsif v like '0%' then
    v := '+44' || substr(v, 2);
  elsif v like '44%' and length(v) = 12 then
    v := '+' || v;
  elsif v like '7%' and length(v) = 10 then
    v := '+44' || v;
  else
    v := '+' || replace(v, '+', '');
  end if;

  -- "+44 (0)7700..." leaves a 0 after the country code.
  if v like '+440%' then
    v := '+44' || substr(v, 5);
  end if;

  return v;
end;
$$;

-- Only used inside place_order; not callable through the API.
revoke all on function public.normalise_phone(text) from public, anon, authenticated;

-- ---------- Customers: one row per phone number ----------
-- If two existing rows share a number this fails on purpose:
-- merge them by hand first (never happens on a fresh database).
update public.customers set phone = public.normalise_phone(phone);
alter table public.customers add constraint customers_phone_key unique (phone);
alter table public.customers add constraint customers_phone_format_check
  check (phone ~ '^\+[1-9][0-9]{6,14}$');

-- ---------- Orders: snapshot of who placed them ----------
alter table public.orders
  add column customer_name  text,
  add column customer_email text;

update public.orders o
set customer_name = c.full_name, customer_email = c.email
from public.customers c
where c.id = o.customer_id;

alter table public.orders
  alter column customer_name set not null,
  add constraint orders_customer_name_check check (length(trim(customer_name)) > 0);

-- ---------- place_order v3 ----------
-- Same arguments as before, so the generated TypeScript types and
-- the grants stay the same. Changes:
--   1. finds the existing customer by normalised phone, or creates one;
--   2. stores the name and email on the order itself;
--   3. applies the pickup discount from shop_settings (never more
--      than the subtotal).
create or replace function public.place_order(
  p_full_name         text,
  p_phone             text,
  p_fulfilment_method public.fulfilment_method,
  p_items             jsonb,
  p_email             text default null,
  p_delivery_zone_id  uuid default null,
  p_delivery_address  text default null,
  p_notes             text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item_count  integer;
  v_matched     integer;
  v_valid_qty   boolean;
  v_subtotal    integer;
  v_fee         integer := 0;
  v_discount    integer := 0;
  v_name        text := trim(p_full_name);
  v_email       text := nullif(trim(p_email), '');
  v_phone       text := public.normalise_phone(p_phone);
  v_customer_id uuid;
  v_order_id    uuid;
  v_reference   text;
begin
  if v_name is null or v_name = '' then
    raise exception 'Name is required';
  end if;
  if v_phone !~ '^\+[1-9][0-9]{6,14}$' then
    raise exception 'Invalid phone number';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Items must be an array';
  end if;
  v_item_count := jsonb_array_length(p_items);
  if v_item_count = 0 or v_item_count > 50 then
    raise exception 'Order must contain between 1 and 50 items';
  end if;

  with requested as (
    select (e ->> 'product_size_id')::uuid as size_id,
           (e ->> 'quantity')::integer     as quantity
    from jsonb_array_elements(p_items) as e
  )
  select count(ps.id),
         coalesce(bool_and(r.quantity between 1 and 20), false),
         coalesce(sum(ps.price_pence * r.quantity), 0)
    into v_matched, v_valid_qty, v_subtotal
  from requested r
  join public.product_sizes ps on ps.id = r.size_id and ps.is_active
  join public.products p       on p.id = ps.product_id and p.is_active;

  if v_matched <> v_item_count then
    raise exception 'One or more items are unavailable';
  end if;
  if not v_valid_qty then
    raise exception 'Quantities must be between 1 and 20';
  end if;

  if p_fulfilment_method = 'delivery' then
    select dz.fee_pence into v_fee
    from public.delivery_zones dz
    where dz.id = p_delivery_zone_id and dz.is_active;
    if not found then
      raise exception 'Invalid delivery zone';
    end if;
  else
    select least(s.pickup_discount_pence, v_subtotal) into v_discount
    from public.shop_settings s
    where s.id;
    v_discount := coalesce(v_discount, 0);
  end if;

  -- Existing customer with this number? Reuse the row and leave its
  -- details untouched; otherwise create it.
  insert into public.customers (full_name, phone, email)
  values (v_name, v_phone, v_email)
  on conflict (phone) do update set phone = excluded.phone
  returning id into v_customer_id;

  insert into public.orders (
    customer_id, customer_name, customer_email,
    fulfilment_method, delivery_zone_id, delivery_address, notes,
    subtotal_pence, delivery_fee_pence, discount_pence, total_pence
  )
  values (
    v_customer_id, v_name, v_email,
    p_fulfilment_method,
    case when p_fulfilment_method = 'delivery' then p_delivery_zone_id end,
    case when p_fulfilment_method = 'delivery' then p_delivery_address end,
    nullif(trim(p_notes), ''),
    v_subtotal, v_fee, v_discount, v_subtotal + v_fee - v_discount
  )
  returning id, reference into v_order_id, v_reference;

  insert into public.order_items (
    order_id, product_size_id, product_name, size_label, unit_price_pence, quantity
  )
  select v_order_id, ps.id, p.name, ps.label, ps.price_pence, r.quantity
  from (
    select (e ->> 'product_size_id')::uuid as size_id,
           (e ->> 'quantity')::integer     as quantity
    from jsonb_array_elements(p_items) as e
  ) r
  join public.product_sizes ps on ps.id = r.size_id
  join public.products p       on p.id = ps.product_id;

  return v_reference;
end;
$$;
