import { CartView } from "@/components/cart-view";
import { getBrand, getCatalogGroups, getProducts } from "@/lib/data";
import type { Metadata } from "next";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Shopping Cart",
  description:
    "Review your supplement stack in your Strive Lebanon cart and proceed to checkout with cash on delivery or Wish transfer.",
  alternates: { canonical: "/cart" },
  robots: {
    index: false,
    follow: true,
  },
};

export default async function CartPage() {
  const [brand, products, groups] = await Promise.all([getBrand(), getProducts(), getCatalogGroups()]);
  const quickLinks = groups
    .flatMap((group) =>
      group.terms.slice(0, 4).map((term) => ({
        label: term.name,
        href: `/shop?${group.slug}=${term.slug}`,
      })),
    )
    .slice(0, 5);

  return (
    <section className="page">
      <CartView currency={brand.currency} products={products} quickLinks={quickLinks} />
    </section>
  );
}
