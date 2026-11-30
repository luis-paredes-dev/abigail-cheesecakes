-- =============================================================
-- Admin product editor: save a product and all its sizes in one
-- transaction, so a failed save can never leave a cake with only
-- some of its sizes updated.
-- =============================================================

-- Size labels stay unique per product, but are checked at the end
-- of the transaction, so two sizes can swap labels in one save.
alter table public.product_sizes
  drop constraint product_sizes_product_id_label_key,
  add constraint product_sizes_product_id_label_key
    unique (product_id, label) deferrable initially deferred;

-- p_product: { id?, slug (new products only), name, description,
--              image_path, is_active, allergens (null | [...]), allergen_note }
-- p_sizes:   [{ id?, label, price_pence, serves, diameter_mm, height_mm, weight_g }]
--            in display order. Sizes missing from the list are deleted;
--            past orders keep their own copy of the size and price.
-- Returns the product id.
--
-- security invoker: runs as the logged-in user, so the RLS admin
-- policies apply to every statement inside it.
create or replace function public.admin_save_product(p_product jsonb, p_sizes jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id        uuid := nullif(p_product ->> 'id', '')::uuid;
  v_allergens public.allergen[];
  v_kept      uuid[];
  v_size      jsonb;
  v_position  integer;
  v_size_id   uuid;
begin
  -- RLS would also block non-admins; this gives a clear error first.
  if not public.is_admin() then
    raise exception 'Only admins can save products';
  end if;

  if p_sizes is null or jsonb_typeof(p_sizes) <> 'array' then
    raise exception 'Sizes must be an array';
  end if;

  -- Missing or null = allergens not filled in yet; [] = none of the 14.
  if jsonb_typeof(p_product -> 'allergens') = 'array' then
    select coalesce(array_agg(distinct a::public.allergen), '{}')
      into v_allergens
    from jsonb_array_elements_text(p_product -> 'allergens') as a;
  end if;

  if v_id is null then
    -- New products go to the end of the list.
    insert into public.products (
      slug, name, description, image_path, is_active, allergens, allergen_note, sort_order
    )
    values (
      p_product ->> 'slug',
      trim(p_product ->> 'name'),
      nullif(trim(p_product ->> 'description'), ''),
      nullif(p_product ->> 'image_path', ''),
      coalesce((p_product ->> 'is_active')::boolean, false),
      v_allergens,
      nullif(trim(p_product ->> 'allergen_note'), ''),
      (select coalesce(max(p.sort_order), 0) + 1 from public.products p)
    )
    returning id into v_id;
  else
    -- The slug is never changed after creation, so shared links keep working.
    update public.products set
      name          = trim(p_product ->> 'name'),
      description   = nullif(trim(p_product ->> 'description'), ''),
      image_path    = nullif(p_product ->> 'image_path', ''),
      is_active     = coalesce((p_product ->> 'is_active')::boolean, is_active),
      allergens     = v_allergens,
      allergen_note = nullif(trim(p_product ->> 'allergen_note'), '')
    where id = v_id;

    if not found then
      raise exception 'Product not found';
    end if;
  end if;

  -- Delete sizes that were removed in the editor.
  select coalesce(array_agg((s ->> 'id')::uuid), '{}')
    into v_kept
  from jsonb_array_elements(p_sizes) as s
  where nullif(s ->> 'id', '') is not null;

  delete from public.product_sizes
  where product_id = v_id and id <> all (v_kept);

  -- Insert new sizes and update existing ones; list position = display order.
  for v_size, v_position in
    select s, ord::integer from jsonb_array_elements(p_sizes) with ordinality as t(s, ord)
  loop
    v_size_id := nullif(v_size ->> 'id', '')::uuid;

    if v_size_id is null then
      insert into public.product_sizes (
        product_id, label, price_pence, serves, diameter_mm, height_mm, weight_g, sort_order
      )
      values (
        v_id,
        trim(v_size ->> 'label'),
        (v_size ->> 'price_pence')::integer,
        (v_size ->> 'serves')::integer,
        (v_size ->> 'diameter_mm')::integer,
        (v_size ->> 'height_mm')::integer,
        (v_size ->> 'weight_g')::integer,
        v_position
      );
    else
      update public.product_sizes set
        label       = trim(v_size ->> 'label'),
        price_pence = (v_size ->> 'price_pence')::integer,
        serves      = (v_size ->> 'serves')::integer,
        diameter_mm = (v_size ->> 'diameter_mm')::integer,
        height_mm   = (v_size ->> 'height_mm')::integer,
        weight_g    = (v_size ->> 'weight_g')::integer,
        sort_order  = v_position
      where id = v_size_id and product_id = v_id;

      -- A size id from another product (or a deleted one) is rejected.
      if not found then
        raise exception 'Size not found';
      end if;
    end if;
  end loop;

  return v_id;
end;
$$;

revoke all on function public.admin_save_product(jsonb, jsonb) from public, anon;
grant execute on function public.admin_save_product(jsonb, jsonb) to authenticated;
