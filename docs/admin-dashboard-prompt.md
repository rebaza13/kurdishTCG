# Prompt: Build the Admin Dashboard (KurdishTCG Marketplace)

You are building **`apps/backend`** — the internal admin dashboard for the KurdishTCG
marketplace. This is a separate app in the same monorepo from the customer storefront
(`apps/frontend`), talking to the **same Supabase project** (ref `sbahhcottihywlmaglvn`).
Full background: `../context.md` and `../.claude/CLAUDE.md`.

Give this whole prompt to an agent (or work through it yourself) to scaffold and build
the app in one pass, the same way `tch/uploads/frontend-ui-prompt.md` was used to build
the storefront.

## Who uses this app

One role only: **admin**. There is no "staff" vs "owner" split for now — anyone who can
sign in is trusted with everything (products, orders, settings). A test admin account
already exists for development:

```
email:    admin@kurdishtcg.test
password: TestAdmin123!
```

## Tech stack (match the storefront, don't reinvent)

- Next.js (App Router), TypeScript, same versions as `apps/frontend/package.json`
- Tailwind CSS v4, **reuse `apps/frontend/src/app/globals.css` token set verbatim**
  (copy it, don't recreate it) — same light "Storefront" / dark "Neon Vault" themes,
  same `next-themes` wiring. The admin should look like the same product family as the
  storefront, not a generic admin template.
- `@supabase/supabase-js`, using the **anon/publishable key only** — every table already
  has RLS policies keyed on `public.is_admin()`, so a signed-in admin's session is
  sufficient. Never embed the service role key in this app either; if a future feature
  genuinely needs it (e.g. deleting an auth user), put it behind a Next.js Route Handler
  that reads it from a server-only env var, never shipped to the client.
- Server Components by default; Client Components only for forms, tables with
  interaction, and the image uploader.
- No i18n routing needed for the admin UI chrome itself (English is fine for admin
  labels/buttons) — but every **product and franchise content field** must collect
  English, Arabic and Sorani Kurdish text side by side (see "Product form" below),
  because that's what the storefront reads per-locale.

## Auth

- Single sign-in page: email + password against Supabase Auth (`signInWithPassword`).
  No public sign-up route — admin accounts are created directly in Supabase (SQL or
  dashboard), never self-served.
- Middleware or a layout-level check: on every route, fetch the session; if there is
  none, or `profiles.role !== 'admin'` for that user, redirect to `/login`. Reading
  `profiles` for the current user is allowed by RLS (`auth.uid() = id`).
- A simple "Sign out" action in the shell header.

## Data model (already live — do not re-design it)

Read `apps/frontend/src/lib/supabase/schema.sql` before writing any query. Tables:
`settings`, `profiles`, `franchises`, `products`, `orders`, `order_items`,
`newsletter_signups`, plus the `product-images` storage bucket. Do not add new tables
without a real need — extend what's there.

Key shapes to know:
- `franchises`: `slug`, `name_en/ar/ckb`, `badge_en/ar/ckb`, `description_en/ar/ckb`,
  `accent` (a `var(--color-*)` CSS reference — see below), `image`, `sort_order`.
- `products`: `id`, `slug`, `franchise_slug`, `product_type` (enum: `single_card`,
  `booster_pack`, `booster_box`, `starter_deck`, `blaster_box`, `collection_box`),
  `name_en/ar/ckb`, `description_en/ar/ckb`, `set_name`, `card_number` (nullable —
  only for singles), `rarity` (nullable enum — only meaningful for `single_card`),
  `price`, `condition`, `grade` (nullable), `image`, `images[]`, `stock`.
- `orders` / `order_items`: cash-on-delivery reservations, not payments. `orders.status`
  is one of `requested → confirmed → delivered → cancelled`. `orders.user_id` is
  nullable (guest checkout is allowed on the storefront).
- `settings`: one singleton row (`id = true`) — `currency`, `whatsapp_number`,
  `contact_email`.

## Pages

### `/login`
Email + password form. On success, redirect to `/`.

### `/` — Dashboard home
At-a-glance cards: total products, total franchises, orders by status (a small count
per status, most useful is the `requested` count since that's the queue needing a
phone call), and a "recent orders" list (last ~10, newest first) linking into the order
detail page.

### `/products`
Table of every product: thumbnail, name (English), franchise, type, price, stock,
rarity. Sortable/filterable by franchise and type at least. A "New product" button.
Row click → edit page. Inline stock quick-edit is a nice-to-have, not required.

### `/products/new` and `/products/[id]/edit`
The core of this app. One form, same fields as `products`:
- Franchise (select, from the `franchises` table — not hardcoded)
- Product type (select, from the enum)
- Set name, card number (only show/require when type is `single_card`), rarity
  (select, only relevant for `single_card` — hide or disable otherwise), condition,
  grade (optional), price, stock
- **Name and Description each need three tabs or three stacked fields: English,
  العربية, کوردی** — label them clearly, and make English required with Arabic/Sorani
  optional-but-nagged (a small warning if left blank, since the storefront falls back
  to English when a translation is missing — see `pick()` in
  `apps/frontend/src/lib/data/index.ts` — but a real product should have all three).
- Image uploader: upload to the `product-images` Supabase Storage bucket under
  `{franchise_slug}/{slug}.webp` for the primary image, and let additional images be
  added to the `images[]` array (stored at `{franchise_slug}/{slug}-2.webp`, etc). Show
  a live preview. Reuse the storefront's `ProductCard` visual treatment for the preview
  if practical — the point is the admin should see roughly what a shopper will see.
- Slug: auto-generate from the English name (kebab-case) but let the admin edit it;
  `id` is `{franchise_slug}-{slug}` and must stay unique (the DB enforces this — surface
  the constraint error legibly rather than a raw Postgres message).
- Save via `insert`/`update` against `products`. Delete needs a confirmation step
  (this is a destructive, hard-to-reverse action — RLS already restricts it to admins,
  but the UI should still ask "are you sure").

### `/franchises`
Same pattern as products but simpler: list + create/edit form for `slug`, `name_en/ar/ckb`,
`badge_en/ar/ckb`, `description_en/ar/ckb`, `image` (upload to
`product-images/franchises/{slug}-cover.webp`), `accent`, `sort_order`. Adding a new
franchise here is what makes it show up on the storefront — no code change needed
there, which is the whole point of this app existing.

For `accent`, either let the admin type a hex color (and store it as a literal hex
rather than forcing a `var(--color-*)` reference), or — better, if you have time — give
a small color picker and store the raw hex; the storefront already just does
`style={{ background: franchise.accent }}`, so a literal hex works fine and is easier
for a non-technical admin than explaining CSS custom properties.

### `/orders`
Table of all orders: date, customer name, phone, city, total, status. Filter by status
— default view should probably be `requested` first since that's the actionable queue.
Row click → order detail.

### `/orders/[id]`
Full order: customer contact info (name, phone, city, address, notes), line items
(product name snapshot, quantity, unit price, line total), subtotal/total, current
status, and a status-change control (a simple select or a row of buttons for
`requested → confirmed → delivered`, plus a `cancel` action). This is where the admin
acts on "call the customer, confirm the order, mark it confirmed" — keep it fast to use
since it'll be the most-visited page day to day.

### `/settings`
Single form editing the one `settings` row: currency (for now just a text field or a
small fixed list — USD is the only wired-up currency on the storefront today, so make
that clear if the admin picks something else), WhatsApp number, contact email. These
feed the storefront's checkout confirmation copy once that's wired up (see Follow-ups).

## Non-goals for this pass

- No multi-admin roles/permissions — every signed-in admin can do everything.
- No image editing/cropping in the browser — the admin uploads an already-sized image
  (the storefront product/franchise images are ~3:4 for cards, ~1:1 for sealed
  product/box photography; mention this in the uploader's helper text rather than
  enforcing it in code).
- No analytics/reporting beyond the simple counts on the dashboard home.
- No Stripe/online payment integration — this store is cash-on-delivery only for now.
- No bulk import/CSV — products are added one at a time through the form.

## Follow-ups worth flagging back to the storefront team (not this app's job to fix)

- `apps/frontend`'s checkout doesn't yet read `settings.whatsapp_number` to show a
  contact number on the confirmation screen — once this app lets an admin set one,
  wire that read on the storefront side.
- `apps/frontend`'s price formatting (`src/lib/utils.ts formatPrice`) is hardcoded to
  USD regardless of `settings.currency` — if the admin ever changes currency here, the
  storefront won't reflect it until that's wired up too.
