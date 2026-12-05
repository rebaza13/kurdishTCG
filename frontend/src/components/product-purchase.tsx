"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Minus, Plus, Store } from "lucide-react";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useCurrentUserId } from "@/lib/use-supabase-user";
import type { Product } from "@tcg/types";

export function ProductPurchase({ product }: { product: Product }) {
  const cartT = useTranslations("cart");
  const t = useTranslations("product");
  const [quantity, setQuantity] = useState(1);
  const userId = useCurrentUserId();

  // Your own marketplace listing: manage it instead of buying it.
  if (userId && product.sellerId === userId) {
    return (
      <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border-[length:var(--border-width)] border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <p className="text-sm">{t("yourListingNote")}</p>
        <Button asChild variant="secondary" className="self-start">
          <Link href="/sell">
            <Store className="size-4" />
            {t("manageListing")}
          </Link>
        </Button>
      </div>
    );
  }

  if (product.stock <= 0) {
    return <AddToCartButton product={product} size="lg" className="w-full justify-center" />;
  }

  return (
    <div className="flex items-stretch gap-3">
      <div className="flex items-center border-[length:var(--border-width)] border-[var(--color-border)] rounded-[var(--radius-sm)]">
        <button
          type="button"
          aria-label={cartT("decrease")}
          disabled={quantity <= 1}
          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
          className="grid size-11 place-items-center cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Minus className="size-3.5" />
        </button>
        <span aria-live="polite" className="min-w-[2rem] text-center text-sm font-heading font-[var(--font-heading-weight)] [font-variant-numeric:tabular-nums]">
          {quantity}
        </span>
        <button
          type="button"
          aria-label={cartT("increase")}
          disabled={quantity >= product.stock}
          onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
          className="grid size-11 place-items-center cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Plus className="size-3.5" />
        </button>
      </div>
      <AddToCartButton product={product} quantity={quantity} size="lg" className="flex-1 justify-center" />
    </div>
  );
}
