# KurdishTCG Marketplace — Project Guide

## What this is
E-commerce storefront for trading card collections across franchises: Riftbound
(League of Legends TCG), Naruto (Kayou), Disney Lorcana, Avatar: The Last Airbender,
SpongeBob, Zootopia. Franchises are admin-managed data (`franchises` table), not a
hardcoded list — new ones are added through the admin dashboard, not code. Build/test
phase, target ~1,000 customers at first real launch. Full background: `../context.md`.
Payments are cash-on-delivery only for now: checkout creates a reservation (`orders`
status `requested`), the shop calls the customer to confirm — no Stripe/online
payment integration exists or is planned for this phase.

## Monorepo layout
```
/frontend              Next.js 16 (App Router) customer storefront — primary focus right now
/dashboard             Next.js admin/inventory tooling
/packages/types        Shared TypeScript types (Product, Franchise, Order, CartItem)
/supabase/migrations   Numbered SQL migrations — the real record of schema changes
```
Repo used to be `/apps/frontend` + `/apps/backend`; it was flattened to the paths
above. Any leftover `apps/` directory on disk is stale and untracked.

## Design system — two full systems, not one system with inverted colors
Light and dark mode are **two separate, already-finished mockups** the user built in
Claude Design — not a single palette inverted. Both live in `../tch/` as `.dc.html`
files (7 screens each: home, franchises, listing, detail, cart, checkout, account;
desktop + mobile).

- **Light = "Storefront"** (`../tch/KurdishTCG Storefront.dc.html`, design system
  `../tch/_ds/modernist-*/`): flat, architectural, Archivo throughout, zero border
  radius anywhere, strong 2px dividers, single red accent `#ec3013` on `#f3f2f2`.
  Grid-visible layout, nothing floats, nothing decorated. Buttons/labels flush-left.
  Photography grayscale via `.grayscale-photo`.
- **Dark = "Neon Vault"** (`../tch/KurdishTCG Neon Vault.dc.html`): near-black
  (`#0a0a12` panel / `#050509` page), rounded (10–18px, pills at 999px), Space
  Grotesk for headings/buttons + IBM Plex Sans for body, purple→cyan→pink gradient
  accent (`#8b5cff → #26d7ff → #ff4ecd`) used on primary CTAs and holo text, soft
  glow shadows instead of hard rules.
- Both are implemented as one semantic token set in
  `frontend/src/app/globals.css` (`--color-*`, `--radius-*`, `--font-*`,
  `--gradient-primary`, `--gradient-text`) switched by
  `[data-theme="light"|"dark"]` on `<html>` — write components against the tokens, never hardcode a hex/radius/font, so the two looks
  stay swappable.
- **Dark is the default.** `theme-provider.tsx` sets `defaultTheme="dark"` with
  system detection off, and `[locale]/layout.tsx` server-renders
  `data-theme="dark"` so the first paint is never a light flash. The toggle only
  offers light↔dark.
- Each franchise gets its own accent color/badge but shares the identical shell,
  type scale and spacing in both themes — never a different layout per franchise.
- Focus rings are always the 2px accent outline, never the browser default blue.

## i18n
Three locales: `en` (LTR), `ar` (RTL), `ckb` — Central Kurdish/Sorani, RTL, written
in Arabic script. Implemented with `next-intl`, locale-prefixed routes
(`/en`, `/ar`, `/ckb`), `dir` set per-locale on `<html>`. Message files at
`frontend/messages/{en,ar,ckb}.json`. When adding UI copy, add the key to all
three files — never hardcode English strings in components.

## Data strategy
Real data only — no Faker, no placeholder image services, no Pokémon/pokemontcg.io.
Every franchise and product is a real, photographed sealed product or single card
(source photos archived at `assets/source-images/`), with English/Arabic/Sorani text
for every name and description. Everything goes through
`frontend/src/lib/data/index.ts`, which queries Supabase and resolves the
current locale's text — components never touch Supabase or translation-picking
directly.

## Supabase
MCP server is registered (`.mcp.json`, project ref `sbahhcottihywlmaglvn`) and
**connected** — schema is applied, catalog is seeded. Schema lives at
`frontend/src/lib/supabase/schema.sql` (source of truth; re-run via the MCP's
`apply_migration` if it ever drifts from the live project). `product-images` is a
public-read storage bucket; writes to any table or to storage require
`public.is_admin()` per RLS — the frontend's anon key can browse and place orders,
but the admin app (`dashboard/`, see `docs/admin-dashboard-prompt.md`) needs a
signed-in admin session for everything else. Never put the service role key in
either app.

## Conventions
- Server Components by default; `"use client"` only where interactive (cart, filters,
  theme/locale switchers, forms).
- Cart state: zustand store, persisted to localStorage, client-only.
- No shadcn CLI scaffolding — bespoke components on Radix primitives, styled to the
  Modernist tokens (shadcn's default look doesn't match this system).
