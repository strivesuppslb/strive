import { getCatalogGroups, getProducts } from "@/lib/data";
import { absoluteUrl } from "@/lib/seo";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

function withLebanonAlternates(url: string) {
  return {
    languages: {
      "en-LB": url,
      "x-default": url,
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const homeUrl = absoluteUrl("/");
  const shopUrl = absoluteUrl("/shop");

  const entries: MetadataRoute.Sitemap = [
    {
      url: homeUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
      alternates: withLebanonAlternates(homeUrl),
    },
    {
      url: shopUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
      alternates: withLebanonAlternates(shopUrl),
    },
  ];

  try {
    const [products, groups] = await Promise.all([getProducts(), getCatalogGroups()]);

    for (const group of groups) {
      for (const term of group.terms) {
        const termUrl = absoluteUrl(`/shop?${group.slug}=${term.slug}`);
        entries.push({
          url: termUrl,
          lastModified: now,
          changeFrequency: "weekly",
          priority: 0.8,
          alternates: withLebanonAlternates(termUrl),
          ...(term.imageUrl ? { images: [absoluteUrl(term.imageUrl)] } : {}),
        });
      }
    }

    for (const product of products) {
      if (!product.isActive) continue;
      const productUrl = absoluteUrl(`/product/${product.slug}`);
      entries.push({
        url: productUrl,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.85,
        alternates: withLebanonAlternates(productUrl),
        ...(product.imageUrl ? { images: [absoluteUrl(product.imageUrl)] } : {}),
      });
    }
  } catch {
    // Keep core storefront URLs available even if catalog fetch fails transiently.
  }

  return entries;
}
