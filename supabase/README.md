# Supabase

Database schema, Row Level Security (RLS) policies, storage configuration and seed data for Abigail's Cheesecakes.

## Layout

| Path          | Purpose                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------- |
| `migrations/` | Ordered SQL migrations. Applied migrations are never edited; changes go in a new migration.   |
| `seed.sql`    | Placeholder catalogue (3 cheesecakes, 6 sizes, 2 delivery zones). Safe to run more than once. |
| `config.toml` | Supabase CLI configuration.                                                                   |

## Applying to a project

```bash
pnpm exec supabase login
pnpm exec supabase link --project-ref <project-ref>
pnpm exec supabase db push --remote --include-seed
```

Regenerate TypeScript types after any schema change:

```bash
pnpm exec supabase gen types typescript --remote --schema public > packages/database/src/types.generated.ts
```

## Security model

RLS is the security boundary: authorization is enforced by Postgres, not by application code. RLS is enabled on every table, and new tables are not auto-exposed to the API; access is granted explicitly in migrations.

**Roles**

- **Visitor** (`anon` role, publishable key): anyone browsing the storefront.
- **Admin**: a signed-in user whose `app_metadata.role` is `admin`. `app_metadata` can only be set server-side, so users cannot grant themselves the role. Checked by `public.is_admin()`.

**Table policies**

| Table            | Visitor                              | Admin                                                  |
| ---------------- | ------------------------------------ | ------------------------------------------------------ |
| `products`       | Read active rows                     | Full access                                            |
| `product_sizes`  | Read active sizes of active products | Full access                                            |
| `delivery_zones` | Read active rows                     | Full access                                            |
| `customers`      | No access                            | Full access                                            |
| `orders`         | No access                            | Full access                                            |
| `order_items`    | No access                            | Full access                                            |
| `shop_settings`  | Read                                 | Update only (the single row can't be added or removed) |

**Placing orders**

Visitors have no direct write access to any table. Orders are created only through the `public.place_order(...)` function, which:

- validates that every item is an active size of an active product, with a quantity of 1–20;
- validates the delivery zone for delivery orders;
- reads prices and delivery fees from the database, never from the client;
- recognises returning customers by phone number (normalised, e.g. `07700 900123` → `+447700900123`) and reuses their row without changing it;
- stores the name and email each order was placed under on the order itself;
- applies the pickup discount from `shop_settings`, never more than the subtotal;
- writes the customer, order and order items in a single transaction;
- returns the order reference for the WhatsApp handoff.

It runs as `security definer` with an empty `search_path` to prevent search-path hijacking.

**Data integrity (enforced by constraints)**

- Money is stored in pence as integers; measurements in mm and grams.
- Delivery orders must have a zone and an address; pickup orders cannot have a delivery fee.
- `total_pence` must equal `subtotal_pence + delivery_fee_pence - discount_pence`.
- Order items store a snapshot of the product name, size and price at the time of ordering.
- One customer row per phone number (`customers_phone_key`).
- `shop_settings` holds exactly one row (boolean primary key that must be `true`).
- `products.allergens` uses the 14 UK allergens. `NULL` means "not filled in yet" and must never be shown as allergen-free; an empty list means "none of the 14".

**Storage**

The `product-images` bucket is public for reading by URL (needed by the storefront) but cannot be listed by visitors. Only admins can upload, replace or delete files. Uploads are limited to JPEG, PNG and WebP, up to 5 MB each.

## Checking the security rules

`pnpm --filter web db:check-rls` acts as an anonymous visitor (the public publishable key) and tries what only admins may do: reading customers and orders, seeing hidden products, changing prices, orders and settings, calling the admin database functions, uploading photos and signing up. Every line must say **BLOCKED**. It never changes real data: writes target ids that don't exist, write back the value already stored, or are undone immediately. Run it after any migration that touches RLS, grants or functions.
