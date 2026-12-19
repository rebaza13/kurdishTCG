# How the product filters work — from zero to finished

This is a walkthrough of one feature in the KurdishTCG app: the rarity/set/sort
filters on a franchise page (e.g. `/en/franchises/pokemon`). I picked this one
to explain because it touches almost everything interesting about how Next.js
apps like this are built: server components, client components, and — the
part that trips people up most — **where the "state" actually lives**.

By the end you should be able to read `src/components/filter-bar.tsx` and
`src/lib/data/index.ts` and understand every line, not just copy them.

---

## 1. The big idea, before any code

Most tutorials teach filtering like this: put the products in a `useState`,
put the filters in another `useState`, and re-filter in the browser whenever
either changes. That works, but it has a real cost here:

- The filtering happens on the **server** in this app (that's where
  `pokemontcg.io` gets fetched from, and later where Supabase queries will
  run). A `useState` filter can't touch that — it only knows about data
  already sent to the browser.
- If filters live in React state, the URL never changes. Refresh the page,
  or send the link to a friend, and the filters are gone.

So instead, the rule this app follows is:

> **The URL is the only source of truth for "what filters are active."**
> Nothing else remembers it — not a `useState`, not a global store.

`/franchises/pokemon?rarity=rare,holo&sort=price-asc` fully describes what
you're looking at. That one rule is what makes the rest of this fall into
place, so keep it in mind as we go.

---

## 2. Step 1 — describe a filter as data

Before writing any UI, decide what a "filter" even *is*. That's just a
TypeScript type, in `packages/types/index.ts`:

```ts
export interface ProductFilters {
  rarity?: Rarity[];
  minPrice?: number;
  maxPrice?: number;
  set?: string;
  query?: string;
  sort?: "newest" | "price-asc" | "price-desc" | "rarity";
  page?: number;
  pageSize?: number;
}
```

Nothing clever here — it's a plain object. But having this *first* matters:
every other piece of the feature (the URL parsing, the filter bar, the
data function) exists to produce or consume exactly this shape. When you're
building your own feature, writing the data shape down before any UI is
usually the fastest way to stop yourself from designing something messy.

---

## 3. Step 2 — the actual filtering logic (pure, boring, testable)

This lives in `src/lib/data/index.ts` and knows nothing about React, URLs,
or HTML. It's just: given a list of products and a `ProductFilters` object,
return the filtered/sorted list.

```ts
function applyFilters(products: Product[], filters: ProductFilters): Product[] {
  let result = products;

  if (filters.rarity?.length) {
    result = result.filter((p) => filters.rarity!.includes(p.rarity));
  }
  if (filters.minPrice != null) {
    result = result.filter((p) => p.price >= filters.minPrice!);
  }
  if (filters.maxPrice != null) {
    result = result.filter((p) => p.price <= filters.maxPrice!);
  }
  if (filters.set) {
    result = result.filter((p) => p.set === filters.set);
  }
  if (filters.query) {
    const q = filters.query.trim().toLowerCase();
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.set.toLowerCase().includes(q) ||
        p.franchise.toLowerCase().includes(q)
    );
  }

  // ...then sort whatever survived the filters
  const sort = filters.sort ?? "newest";
  const rarityRank: Record<string, number> = {
    common: 0, uncommon: 1, rare: 2, holo: 3, ultra: 4, promo: 5, secret: 6,
  };
  result = [...result].sort((a, b) => {
    switch (sort) {
      case "price-asc": return a.price - b.price;
      case "price-desc": return b.price - a.price;
      case "rarity": return rarityRank[b.rarity] - rarityRank[a.rarity];
      case "newest":
      default: return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    }
  });

  return result;
}
```

A few small things worth noticing, because they're patterns you'll reuse
constantly:

- **Every `if` reassigns `result`, never mutates the original array.**
  `.filter()` already returns a new array, so this is naturally safe — we
  never accidentally filter the caller's data out from under them.
- **The rarity sort is a lookup table, not a chain of `if`s.** `rarityRank`
  turns "how rare is this card" into a plain number, so sorting by rarity is
  just subtracting two numbers. Whenever you catch yourself writing
  `if (x === "a") return 0; if (x === "b") return 1; ...`, a lookup object
  like this is almost always shorter and easier to extend.
- **`[...result].sort(...)`** — `.sort()` mutates the array it's called on.
  Spreading into a new array first (`[...result]`) means we don't quietly
  mutate `result` (which might still be the *original* `products` array, if
  none of the `if`s above ran). This is the kind of bug that only shows up
  later, somewhere completely unrelated — worth building the reflex now.

This function is intentionally boring. That's the point: it's easy to read,
and if something's ever wrong with filtering, this is the one place to look.

---

## 4. Step 3 — plugging it into pagination and multi-franchise search

`applyFilters` works on one array. `getProducts` (same file) is the function
every page actually calls — it decides *which* products to filter, then
slices out one page of results:

```ts
export async function getProducts(
  franchise: FranchiseSlug | FranchiseSlug[] | undefined,
  filters: ProductFilters = {}
): Promise<ProductListResult> {
  const slugs = franchise
    ? Array.isArray(franchise) ? franchise : [franchise]
    : FRANCHISE_ORDER; // no franchise given -> search everything

  const lists = await Promise.all(slugs.map(allProductsForFranchise));
  const all = lists.flat();
  const filtered = applyFilters(all, filters);

  const pageSize = filters.pageSize ?? 24;
  const page = filters.page ?? 1;
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);
  const sets = Array.from(new Set(all.map((p) => p.set))).sort();

  return { items, total: filtered.length, page, pageSize, sets };
}
```

Two things to call out:

- `getProducts(undefined, ...)` searches **every** franchise (used by
  `/search`), `getProducts("pokemon", ...)` searches just one (used by
  `/franchises/pokemon`). Same function, because the only difference is
  *which* array of products goes into `applyFilters`.
- `sets` is computed from `all` (before filtering), not `filtered`. That's
  deliberate — the "Set" dropdown in the filter bar should always list every
  set that *could* be selected, not shrink away as you narrow other filters.

---

## 5. Step 4 — reading the URL on the server

This is the Next.js-specific part. The page component for
`/franchises/[franchise]` is a Server Component — it runs on the server, and
in Next.js 15+ (this app is on Next 16), both the dynamic route params *and*
the query string (`searchParams`) arrive as **Promises** you have to
`await`:

```tsx
export default async function FranchiseListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; franchise: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { franchise: franchiseParam } = await params;
  const sp = await searchParams;

  const page = Number(sp.page ?? 1) || 1;
  const rarity = sp.rarity?.split(",").filter(Boolean) as Rarity[] | undefined;

  const result = await getProducts(franchise, {
    page,
    pageSize: 24,
    rarity,
    set: sp.set,
    query: sp.q,
    sort: sp.sort ?? "newest",
  });
  // ...render result.items
}
```

Why is `searchParams` a `Record<string, string | undefined>` and not
something richer? Because that's literally all a URL query string *is* — a
flat bag of strings. `?rarity=rare,holo` arrives as
`{ rarity: "rare,holo" }`. There's no array type in a URL, so multiple
selected rarities get joined with commas and split back apart here with
`.split(",")`. That one line is the entire "protocol" between the filter UI
and the server — as long as both sides agree URLs look like
`rarity=a,b,c`, everything else works.

This function re-runs **every time you navigate to a new URL** — including
just changing the query string. That's the whole trick: we don't need to
manually "refetch" anything. Changing the URL *is* the refetch.

---

## 6. Step 5 — the control panel itself

Here's the part that's actually on screen: `src/components/filter-bar.tsx`.
It has to be a **Client Component** (`"use client"` at the top) because it
listens to clicks — Server Components can't have `onClick` handlers, they
only run once on the server to produce HTML.

### Reading the current state — *from the URL*, not from `useState`

```tsx
"use client";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";

export function FilterBar({ sets }: { sets: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeRarities = searchParams.get("rarity")?.split(",").filter(Boolean) ?? [];
  const activeSet = searchParams.get("set") ?? "";
  const activeSort = searchParams.get("sort") ?? "newest";
  // ...
}
```

This is the piece that surprises people coming from a "everything is
`useState`" mental model: **there is no local state for "which rarities are
checked."** `useSearchParams()` is a hook that reads the current URL, live.
The checkbox's `checked` prop is computed straight from it
(`activeRarities.includes(r)`). If the URL doesn't say `rarity=` includes
`"rare"`, the box isn't checked — full stop, no separate variable to get out
of sync.

*(Note: `usePathname`/`useRouter` come from `@/i18n/navigation`, a thin
wrapper next-intl provides — they behave like the normal Next.js ones but
also know how to keep the `/en`/`/ar`/`/ckb` prefix in the URL when
navigating.)*

### Writing a change — build a new URL, then navigate to it

Every control (checkbox, two `<select>`s) needs to do the same three things:
take the current URL's params, change one thing, navigate there. So that's
factored into one helper:

```tsx
function updateParams(mutate: (params: URLSearchParams) => void) {
  const params = new URLSearchParams(searchParams.toString());
  mutate(params);
  params.delete("page"); // any filter change resets pagination
  router.push(`${pathname}?${params.toString()}` as never);
}
```

`URLSearchParams` is a built-in browser API for exactly this — it knows how
to parse and stringify a query string so you don't hand-write
`"rarity=" + values.join(",") + "&set=" + ...` and get the escaping wrong.
`updateParams` takes a small callback that mutates a *copy* of the current
params, then pushes the result as the new URL. `router.push` is what
triggers the whole page to re-run on the server with the new
`searchParams` — this is the one line that closes the loop back to Step 5.

Resetting `page` on every change is a deliberate UX choice: if you're on
page 3 of "all rarities" and you check "holo", you almost certainly don't
want to land on page 3 of "holo only" (which might not even exist) — you
want to start over at page 1.

### Toggling one checkbox — a `Set`, not an array `if`

```tsx
function toggleRarity(r: Rarity) {
  updateParams((params) => {
    const next = new Set(activeRarities);
    if (next.has(r)) next.delete(r);
    else next.add(r);
    if (next.size) params.set("rarity", Array.from(next).join(","));
    else params.delete("rarity");
  });
}
```

`Set` is the right tool whenever you're thinking "is this thing in this
group, yes/no, and I want to add/remove it" — that's exactly a checkbox.
`activeRarities` (the array we read from the URL) goes into a `Set` so
`.has()`/`.delete()`/`.add()` are all one call each instead of manual
`array.indexOf` / `array.splice` juggling. Then it's flattened back to a
comma string for the URL (`Array.from(next).join(",")`), or the whole
`rarity` param is dropped if nothing's left checked — we don't want
`?rarity=` sitting in the URL meaning "no rarities," since that's
indistinguishable from "not filtering by rarity" and would be confusing to
read later.

### The two `<select>`s — same idea, simpler

```tsx
<select
  value={activeSet}
  onChange={(e) =>
    updateParams((params) => {
      if (e.target.value) params.set("set", e.target.value);
      else params.delete("set");
    })
  }
>
```

Same `updateParams` helper, just setting one key instead of toggling one
item in a set. This is a **controlled** `<select>` — its `value` prop is
`activeSet` (derived from the URL), not something the `<select>` manages
itself, so it can never drift out of sync with what the URL actually says.

### Clearing everything

```tsx
{hasFilters && (
  <button onClick={() => router.push(pathname as never)}>
    {t("clearFilters")}
  </button>
)}
```

No query string at all — just the bare pathname. Since every piece of state
in this component is *derived from the URL*, navigating to a URL with no
query params instantly means "nothing is active" everywhere, with zero extra
code.

---

## 7. The whole loop, end to end

Put together, checking a rarity box does this:

1. You click the "Holo" checkbox.
2. `toggleRarity("holo")` runs → builds a new `URLSearchParams` with
   `rarity=holo` added, `page` removed.
3. `router.push("/franchises/pokemon?rarity=holo")`.
4. Next.js re-runs `FranchiseListingPage` **on the server** with the new URL.
5. `sp.rarity` is now `"holo"` → `rarity = ["holo"]`.
6. `getProducts("pokemon", { rarity: ["holo"], ... })` runs.
7. `applyFilters` filters the Pokémon array down to holo cards, sorts it.
8. The page re-renders with the filtered `<ProductCard>` grid.
9. Back in the browser, `FilterBar` re-reads `useSearchParams()` — the
   checkbox shows checked because the URL now says so.

Nothing in that chain is "manually kept in sync." Every step just reads the
step before it.

---

## 8. Why bother — what this buys you

- **Shareable, bookmarkable, back-button-able.** Copy the URL mid-filter,
  send it to someone, hit browser back — it all just works, for free.
- **One source of truth.** There's no world where "the checkbox says checked
  but the results don't match" — they're both reading the same URL.
- **The server does the filtering.** Today that's an in-memory array; later
  (see `.claude/TODO.md` phase 6) `lib/data/index.ts` gets rewritten to run
  a Supabase query instead. `FilterBar` and the page component don't change
  at all — they only ever talked to `ProductFilters` and a URL, never to
  "how filtering is implemented."

The trade-off: this pattern is slightly more ceremony than a plain
`useState` for a truly local, throwaway bit of UI (like "is this dropdown
open"). Use `useState` for that. Reach for "URL is the state" specifically
when the state describes *what the user is looking at* — filters, search
queries, the active tab on a page, pagination — anything you'd want a
refresh or a shared link to preserve.

---

## 9. Try it yourself

Good next exercises, roughly in order of difficulty:

1. **Add a price range filter.** The `ProductFilters` type already has
   `minPrice`/`maxPrice` and `applyFilters` already handles them — only
   `FilterBar` and the listing page's `searchParams` parsing need updating.
   Follow the exact pattern the `set` dropdown uses.
2. **Make the header search box debounce.** Right now it only searches on
   submit. Try making it push a new URL automatically ~300ms after you stop
   typing (look up `useDeferredValue` or a manual `setTimeout` + cleanup in
   a `useEffect`).
3. **Persist the sort choice across franchises.** Right now switching from
   Pokémon to Lego Legends resets sort to "newest." Could you carry it over?
   (Hint: where would you store something that should survive a full
   navigation to a different page, if not the URL of *that* page?)

If you get stuck, the real files are at:
- `src/lib/data/index.ts` — `applyFilters`, `getProducts`
- `src/components/filter-bar.tsx` — the UI
- `src/app/[locale]/franchises/[franchise]/page.tsx` — where they meet
