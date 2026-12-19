# Frontend TODO — apps/frontend

Status snapshot for the KurdishTCG customer storefront. Update as work lands.

## Done
- [x] Monorepo scaffold, design tokens (Storefront light / Neon Vault dark), i18n
      shell (en/ar/ckb with RTL), shared header/footer, cart drawer + store
- [x] Supabase project connected: schema applied (`src/lib/supabase/schema.sql`) —
      settings, profiles, franchises, products, orders, order_items,
      newsletter_signups, `product-images` storage bucket, all RLS policies
- [x] Real catalog seeded: 6 franchises (Riftbound, Naruto, Disney Lorcana, Avatar,
      SpongeBob, Zootopia), 25 real products from photographed sealed
      product/single-card images (no Faker, no Pokémon/pokemontcg.io) — every
      product and franchise carries English/Arabic/Sorani text
- [x] Source photos archived at `assets/source-images/tcg-photos/` (36 originals);
      the ~31 processed/cropped derivatives actually in use are uploaded to the
      `product-images` bucket, not committed to the repo
- [x] `lib/data` rewritten against Supabase (was Faker + pokemontcg.io mock layer);
      every page/component updated for the new `FranchiseSlug`/`Product` shape
- [x] Hero, franchise grid and featured rail are fully dynamic off real DB data —
      no hardcoded franchise bias
- [x] Checkout rewritten: cash-on-delivery reservation only (full name, phone,
      city, address, notes → inserts into `orders`/`order_items`), no fake
      card/CVC fields, works for guest and signed-in checkout
- [x] Account page: real Supabase email/password auth + "Continue with Google"
      (`signInWithOAuth`), order history read from `orders` via RLS
- [x] Newsletter footer form writes to `newsletter_signups` for real
- [x] Test accounts: `admin@kurdishtcg.test` / `TestAdmin123!` (role `admin`),
      `customer@kurdishtcg.test` / `TestCustomer123!` (role `customer`)
- [x] Cleanup: removed Faker/tsx/dotenv/zod deps, old seed script, unused default
      Next.js SVGs, three `tch/` exploration mockups (kept the two finished ones)

## Not started / needs a human step
- [ ] **Enable Google as an auth provider** in the Supabase dashboard
      (Authentication → Providers → Google) with a Google Cloud OAuth client —
      redirect URI is `https://sbahhcottihywlmaglvn.supabase.co/auth/v1/callback`.
      The code path is already wired (`account` page); it just errors gracefully
      with "Google sign-in isn't set up yet" until this is done.
- [ ] Wire `settings.whatsapp_number` / `settings.contact_email` into the checkout
      confirmation screen once an admin has set them (see admin dashboard prompt,
      "Follow-ups")
- [ ] `formatPrice` (`src/lib/utils.ts`) is hardcoded to USD regardless of
      `settings.currency` — fine while the store only sells in USD, revisit if
      that changes
- [ ] `/sell` page is still a disabled "Coming soon" stub — no backing table or
      flow designed yet
- [ ] 375px responsive pass and the two theme mockups haven't been re-verified
      in-browser since the catalog swap — screenshot-check both themes once the
      dev server is running against the new data
- [ ] `npm run build` / `npx eslint .` haven't been re-run since this pass —
      do that before shipping
