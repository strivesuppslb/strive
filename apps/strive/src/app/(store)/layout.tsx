import { CartProvider } from "@/components/cart-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { isSupabaseConfigured } from "@/lib/config";
import { getBrand, getCatalogGroups, getProducts, getSessionProfile } from "@/lib/data";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: ReactNode }) {
  const [profile, products, brand, groups] = await Promise.all([
    getSessionProfile(),
    getProducts(),
    getBrand(),
    getCatalogGroups(),
  ]);

  return (
    <CartProvider>
      <div className="store-shell">
        <SiteHeader
          accountName={profile?.fullName ?? null}
          isAdmin={Boolean(profile && profile.role === "admin" && profile.brandId === brand.id)}
          currency={brand.currency}
          products={products.map((product) => ({
            slug: product.slug,
            name: product.name,
            category: product.category,
            description: product.description,
            priceCents: product.priceCents,
            imageUrl: product.imageUrl,
          }))}
          menus={groups
            .filter((group) => group.terms.length > 0)
            .map((group) => ({
              label: group.name,
              items: group.terms.map((term) => ({
                href: `/shop?${group.slug}=${term.slug}`,
                label: term.name,
                imageUrl: term.imageUrl,
              })),
            }))}
        />
        {isSupabaseConfigured() ? null : (
          <p className="preview-banner">
            Preview catalog. Product photos are placeholders until the live catalog has its own images.
          </p>
        )}
        <main>{children}</main>
        <SiteFooter groups={groups} />
      </div>
    </CartProvider>
  );
}
