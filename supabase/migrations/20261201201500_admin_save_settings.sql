-- =============================================================
-- Admin settings page: save the shop details and every delivery
-- area in one transaction, like admin_save_product.
-- =============================================================

-- Area names stay unique, but are checked at the end of the
-- transaction, so two areas can swap names in one save.
alter table public.delivery_zones
  drop constraint delivery_zones_name_key,
  add constraint delivery_zones_name_key unique (name) deferrable initially deferred;

-- p_settings: { pickup_discount_pence, whatsapp_number, instagram_handle,
--               tiktok_handle, contact_email }  ("" or null = not set)
-- p_zones:    [{ id?, name, description, fee_pence, is_active }] in display order.
--             Areas missing from the list are deleted. An area that past
--             orders used can't be deleted (the foreign key protects those
--             orders), so the whole save fails instead; the admin panel only
--             offers to switch those off.
--
-- security invoker: runs as the logged-in user, so RLS applies throughout.
create or replace function public.admin_save_settings(p_settings jsonb, p_zones jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kept     uuid[];
  v_zone     jsonb;
  v_position integer;
  v_zone_id  uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change settings';
  end if;
  if p_zones is null or jsonb_typeof(p_zones) <> 'array' then
    raise exception 'Delivery areas must be an array';
  end if;

  update public.shop_settings set
    pickup_discount_pence = coalesce((p_settings ->> 'pickup_discount_pence')::integer, 0),
    whatsapp_number       = nullif(trim(p_settings ->> 'whatsapp_number'), ''),
    instagram_handle      = nullif(trim(p_settings ->> 'instagram_handle'), ''),
    tiktok_handle         = nullif(trim(p_settings ->> 'tiktok_handle'), ''),
    contact_email         = nullif(trim(p_settings ->> 'contact_email'), '')
  where id;

  if not found then
    raise exception 'Shop settings row is missing';
  end if;

  select coalesce(array_agg((z ->> 'id')::uuid), '{}')
    into v_kept
  from jsonb_array_elements(p_zones) as z
  where nullif(z ->> 'id', '') is not null;

  delete from public.delivery_zones where id <> all (v_kept);

  for v_zone, v_position in
    select z, ord::integer from jsonb_array_elements(p_zones) with ordinality as t(z, ord)
  loop
    v_zone_id := nullif(v_zone ->> 'id', '')::uuid;

    if v_zone_id is null then
      insert into public.delivery_zones (name, description, fee_pence, is_active, sort_order)
      values (
        trim(v_zone ->> 'name'),
        nullif(trim(v_zone ->> 'description'), ''),
        (v_zone ->> 'fee_pence')::integer,
        coalesce((v_zone ->> 'is_active')::boolean, true),
        v_position
      );
    else
      update public.delivery_zones set
        name        = trim(v_zone ->> 'name'),
        description = nullif(trim(v_zone ->> 'description'), ''),
        fee_pence   = (v_zone ->> 'fee_pence')::integer,
        is_active   = coalesce((v_zone ->> 'is_active')::boolean, is_active),
        sort_order  = v_position
      where id = v_zone_id;

      if not found then
        raise exception 'Delivery area not found';
      end if;
    end if;
  end loop;
end;
$$;

revoke all on function public.admin_save_settings(jsonb, jsonb) from public, anon;
grant execute on function public.admin_save_settings(jsonb, jsonb) to authenticated;
