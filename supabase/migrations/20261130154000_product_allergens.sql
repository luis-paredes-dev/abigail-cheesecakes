-- =============================================================
-- Allergen information per product (the 14 allergens UK law
-- requires to be declared).
--
-- allergens = NULL  -> not filled in yet: the storefront must NOT
--                      present the cake as allergen-free.
-- allergens = '{}'  -> Abigail confirmed it contains none of the 14.
-- =============================================================

create type public.allergen as enum (
  'celery',
  'cereals_containing_gluten',
  'crustaceans',
  'eggs',
  'fish',
  'lupin',
  'milk',
  'molluscs',
  'mustard',
  'peanuts',
  'sesame',
  'soybeans',
  'sulphites',
  'tree_nuts'
);

alter table public.products
  add column allergens     public.allergen[],
  add column allergen_note text
    check (allergen_note is null or length(trim(allergen_note)) between 1 and 500);

comment on column public.products.allergens is
  'NULL = not yet specified (never show as allergen-free); empty array = none of the 14.';
comment on column public.products.allergen_note is
  'Free text, e.g. "Made in a kitchen that also handles nuts".';
