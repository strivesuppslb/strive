import { ShopBrowser } from "@/components/shop-browser";
import { getBrand, getCatalogGroups, getProducts } from "@/lib/data";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, brand, products, groups] = await Promise.all([
    searchParams,
    getBrand(),
    getProducts(),
    getCatalogGroups(),
  ]);
  const initial: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") initial[key] = value;
  }

  return <ShopBrowser products={products} currency={brand.currency} groups={groups} initial={initial} />;
}
