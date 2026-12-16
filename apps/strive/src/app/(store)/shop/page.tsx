import { JsonLd } from "@/components/json-ld";
import { ShopBrowser } from "@/components/shop-browser";
import { getBrand, getCatalogGroups, getProducts } from "@/lib/data";
import {
  breadcrumbJsonLd,
  buildShopSeoCopy,
  itemListJsonLd,
} from "@/lib/seo";
import type { CatalogGroup, Product } from "@repo/commerce";
import type { Metadata } from "next";

type SearchParams = Record<string, string | string[] | undefined>;

function resolveShopFilters(params: SearchParams, groups: CatalogGroup[], products: Product[]) {
  const initial: Record<string, string> = {};
  const activeTerms: { group: CatalogGroup; term: CatalogGroup["terms"][number] }[] = [];

  for (const group of groups) {
    const raw = params[group.slug];
    if (typeof raw !== "string") continue;
    const match = group.terms.find((term) => term.slug === raw);
    if (!match) continue;
    initial[group.slug] = match.slug;
    activeTerms.push({ group, term: match });
  }

  const rawQuery = typeof params.q === "string" ? params.q.trim() : "";
  const needle = rawQuery.toLowerCase();

  const matching = products.filter((product) => {
    const matchesTerms = activeTerms.every(({ group, term }) =>
      product.terms?.some((item) => item.groupSlug === group.slug && item.slug === term.slug),
    );
    if (!matchesTerms) return false;
    if (!needle) return true;
    return (
      product.name.toLowerCase().includes(needle) ||
      product.category.toLowerCase().includes(needle) ||
      product.description.toLowerCase().includes(needle)
    );
  });

  return { initial, activeTerms, searchQuery: rawQuery, matching };
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const [params, products, groups] = await Promise.all([
    searchParams,
    getProducts(),
    getCatalogGroups(),
  ]);
  const { activeTerms, searchQuery, matching } = resolveShopFilters(params, groups, products);
  const seo = buildShopSeoCopy(groups, activeTerms, matching.length, searchQuery);

  return {
    title: seo.title,
    description: seo.description,
    alternates: {
      canonical: seo.canonical,
      languages: {
        "en-LB": seo.canonical,
        "x-default": seo.canonical,
      },
    },
    openGraph: {
      title: `${seo.title} | Strive Lebanon`,
      description: seo.description,
      url: seo.canonical,
    },
    twitter: {
      title: `${seo.title} | Strive Lebanon`,
      description: seo.description,
    },
    ...(seo.indexable
      ? {}
      : {
          robots: {
            index: false,
            follow: true,
          },
        }),
  };
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [params, brand, products, groups] = await Promise.all([
    searchParams,
    getBrand(),
    getProducts(),
    getCatalogGroups(),
  ]);

  const { initial, activeTerms, searchQuery, matching } = resolveShopFilters(
    params,
    groups,
    products,
  );
  const seo = buildShopSeoCopy(groups, activeTerms, matching.length, searchQuery);

  const breadcrumbs = [
    { name: "Home", url: "/" },
    { name: "Shop", url: "/shop" },
    ...(activeTerms.length === 1
      ? [
          {
            name: activeTerms[0].term.name,
            url: `/shop?${activeTerms[0].group.slug}=${activeTerms[0].term.slug}`,
          },
        ]
      : []),
  ];

  const browserKey = `${Object.entries(initial)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("&")}|${searchQuery}`;

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd(breadcrumbs),
          itemListJsonLd(matching, seo.title, seo.canonical),
        ]}
      />
      <ShopBrowser
        key={browserKey}
        products={products}
        currency={brand.currency}
        groups={groups}
        initial={initial}
        initialQuery={searchQuery}
      />
    </>
  );
}
