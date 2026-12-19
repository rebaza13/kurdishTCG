# Prompt: Build the Customer-Facing Frontend UI (TCG Marketplace)

You are building the **frontend web app** for a TCG (trading card game) marketplace called
[PROJECT NAME]. This is one app inside a monorepo — you are only responsible for the
customer-facing storefront, not the backend/admin app.

## Project context

We sell trading card collections across multiple franchises:
Pokémon, Lego Legends, Avatar, SpongeBob, Zootopia (more may be added later).

This is currently the **testing/build phase** — there is no live backend yet. Build the UI
against a local mock data layer (see "Data" section below) so it can later be swapped for
real Supabase queries without changing component code.

## Tech stack (required)

- Next.js (App Router), TypeScript
- Tailwind CSS + shadcn/ui for components
- Server Components by default; Client Components only where interactivity is required
  (cart, filters, quantity selectors, checkout form)
- ISR (Incremental Static Regeneration) for product listing/detail pages
- Suspense/streaming for slower or secondary data (e.g. "related cards")

## Monorepo structure

This app lives at `apps/frontend` inside the monorepo (sibling to `apps/backend`, which
handles admin/inventory tooling and is out of scope for you). Do not create backend routes
or a database connection here — only consume data through a typed `lib/data/*` layer that
we will later point at real APIs.

## Data (mock layer for now)

- Do NOT invent your own placeholder card data by hand.
- Pokémon cards: fetch real card data and images from the free public API at
  `https://pokemontcg.io` (no key required for light use; JSON responses include name, set,
  rarity, and high-res image URLs).
- All other franchises (Lego Legends, Avatar, SpongeBob, Zootopia): generate mock product
  data using Faker.js, with placeholder images from `https://picsum.photos` or
  `https://placehold.co`.
- Wrap both sources behind a single interface, e.g. `getProducts()`, `getProductBySlug()`,
  `getFranchises()`, so the real backend can replace this layer later with zero component
  changes.

## Pages to build

1. **Home** — hero, featured franchises, featured cards carousel
2. **Franchise listing** — grid of all franchises (Pokémon, Lego Legends, Avatar,
   SpongeBob, Zootopia), each with its own accent color/branding
3. **Product listing (per franchise)** — filterable/sortable grid (rarity, price, set),
   pagination
4. **Product detail** — large card image, rarity badge, price, set info, "add to cart"
5. **Cart** — client-side cart drawer/page, quantity adjust, remove, subtotal
6. **Checkout (UI only)** — form for shipping/payment fields; no real payment integration
   yet, just the UI and client-side validation
7. **Account (UI only)** — login/signup forms, order history placeholder

## Design requirements

- Clean, modern e-commerce aesthetic — think collector/hobby-shop energy, not generic
  SaaS. Avoid default/templated Tailwind looks (no default blue-600 everything).
- Each franchise should feel visually distinct (accent color, maybe a themed badge) while
  sharing the same layout shell, typography scale, and spacing system.
- Fully responsive: mobile-first, test down to 375px width.
- Accessible: proper semantic HTML, keyboard-navigable cart/menus, sufficient color
  contrast, alt text on all card images.
- Reusable component set: `ProductCard`, `PriceTag`, `RarityBadge`, `FranchiseCard`,
  `CartDrawer`, `FilterBar`.

## Deliverable

A working Next.js app with the pages above, populated with real Pokémon data (via
pokemontcg.io) and Faker-generated data for the other franchises, ready to demo in the
browser. Note any assumptions you made in a short summary at the end.
