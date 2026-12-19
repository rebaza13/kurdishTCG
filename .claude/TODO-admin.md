# Admin/Backend TODO — apps/backend

Status snapshot for the KurdishTCG admin dashboard. Nothing in `apps/backend` has
been scaffolded yet — this is the build queue for it.

## Not started
- [ ] Scaffold `apps/backend` (Next.js App Router, same versions as `apps/frontend`)
      — full spec is `docs/admin-dashboard-prompt.md`, written the same way
      `tch/uploads/frontend-ui-prompt.md` drove the storefront build. Read that
      file before starting; this TODO is deliberately short because the detail
      lives there.
- [ ] Admin auth (email/password only, `profiles.role === 'admin'` gate) — test
      account already exists: `admin@kurdishtcg.test` / `TestAdmin123!`
- [ ] Dashboard home (counts + recent/`requested` orders queue)
- [ ] Products: list, create, edit, delete — EN/AR/CKB fields for name+description,
      image upload to the `product-images` bucket
- [ ] Franchises: list, create, edit — same bucket, `franchises/{slug}-cover.webp`
- [ ] Orders: list (filter by status), detail view, status transitions
      (`requested → confirmed → delivered`, or `cancelled`)
- [ ] Settings: currency, WhatsApp number, contact email (single row)

## Already in place, ready for the admin app to use
- [x] Schema + RLS (`apps/frontend/src/lib/supabase/schema.sql`) — every write
      policy already checks `public.is_admin()`, so the admin app needs only the
      anon/publishable key plus a signed-in admin session, never the service
      role key
- [x] `product-images` storage bucket exists and is public-read, admin-write
