import type { Brand, CatalogGroup, Product } from "@repo/commerce";
import {
  STORE_INSTAGRAM_URL,
  STORE_PHONE_RAW,
} from "@/lib/contact";
import { productHouse } from "@/lib/houses";

export const DEFAULT_SITE_URL = "https://www.strivesuppslb.com";

function normalizeSiteUrl(raw?: string): string {
  const value = raw?.trim();
  if (!value) return DEFAULT_SITE_URL;
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(withProtocol);
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE_URL = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
export const SITE_NAME = "Strive";
export const SITE_FULL_NAME = "Strive Performance Nutrition";
export const SITE_COUNTRY_CODE = "LB";
export const SITE_COUNTRY_NAME = "Lebanon";

export const DEFAULT_TITLE = "Strive — Authentic Gym Supplements in Lebanon";
export const DEFAULT_DESCRIPTION =
  "Shop authentic whey protein, creatine monohydrate, pre-workout & gym supplements in Lebanon at Strive. Fast delivery across Lebanon with cash on delivery or Wish transfer.";

export const DEFAULT_KEYWORDS = [
  "supplements Lebanon",
  "gym supplements Lebanon",
  "sports nutrition Lebanon",
  "whey protein Lebanon",
  "whey isolate Lebanon",
  "creatine monohydrate Lebanon",
  "pre-workout Lebanon",
  "amino acids Lebanon",
  "mass gainer Lebanon",
  "protein powder Beirut",
  "buy supplements online Lebanon",
  "authentic supplements Lebanon",
  "Applied Nutrition Lebanon",
  "Rule One Lebanon",
  "MuscleTech Lebanon",
  "Strive supplements",
  "Strive Performance Nutrition",
  "cash on delivery supplements Lebanon",
];

export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, `${SITE_URL}/`).toString();
}

export function truncateMeta(text: string, maxLength = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[.,;:\-–—\s]+$/, "")}…`;
}

export function productAltText(product: { name: string; category?: string | null }): string {
  const name = product.name.trim();
  const category = product.category?.trim();
  if (category && !name.toLowerCase().includes(category.toLowerCase())) {
    return `${name} — ${category} supplement at Strive Lebanon`;
  }
  return `${name} supplement at Strive Lebanon`;
}

export function termAltText(termName: string, groupName?: string): string {
  const term = termName.trim();
  const group = groupName?.trim().toLowerCase();
  if (group && (group.includes("brand") || group.includes("house"))) {
    return `${term} authentic supplements available in Lebanon at Strive`;
  }
  if (term.toLowerCase().includes("supplement")) {
    return `${term} in Lebanon at Strive`;
  }
  return `${term} supplements in Lebanon at Strive`;
}

export function serializeJsonLd(data: Record<string, unknown> | Record<string, unknown>[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function detectProductBrand(product: Product): string {
  const brandTerm = product.terms?.find((term) => {
    const slug = term.groupSlug.toLowerCase();
    const group = term.group.toLowerCase();
    return slug.includes("brand") || group.includes("brand") || slug.includes("house");
  });
  if (brandTerm) return brandTerm.name;

  const house = productHouse(product.name);
  if (house === "applied-nutrition") return "Applied Nutrition";
  if (house === "rule-one") return "Rule One";
  if (house === "muscletech") return "MuscleTech";
  return SITE_NAME;
}

function productPriceRangeCents(product: Product): { minCents: number; maxCents: number; count: number } {
  const pricedGroups = (product.options ?? [])
    .map((group) =>
      group.values
        .map((value) => value.priceCents)
        .filter((price): price is number => price != null && price > 0),
    )
    .filter((prices) => prices.length > 0);

  if (pricedGroups.length === 0) {
    return { minCents: product.priceCents, maxCents: product.priceCents, count: 1 };
  }

  const minCents = pricedGroups.reduce((sum, prices) => sum + Math.min(...prices), 0);
  const maxCents = pricedGroups.reduce((sum, prices) => sum + Math.max(...prices), 0);
  const count = pricedGroups.reduce((acc, prices) => acc * prices.length, 1);
  return { minCents, maxCents, count };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_FULL_NAME,
    alternateName: SITE_NAME,
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/brand/strive-logo.jpg"),
    },
    image: absoluteUrl("/opengraph-image"),
    description: DEFAULT_DESCRIPTION,
    telephone: STORE_PHONE_RAW,
    priceRange: "$$",
    currenciesAccepted: "USD",
    paymentAccepted: "Cash on Delivery, Wish Transfer",
    areaServed: {
      "@type": "Country",
      name: SITE_COUNTRY_NAME,
    },
    address: {
      "@type": "PostalAddress",
      addressCountry: SITE_COUNTRY_CODE,
    },
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: STORE_PHONE_RAW,
        contactType: "customer service",
        areaServed: SITE_COUNTRY_CODE,
        availableLanguage: ["English", "Arabic"],
      },
    ],
    sameAs: [STORE_INSTAGRAM_URL],
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE_FULL_NAME,
    alternateName: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    inLanguage: "en-LB",
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/shop?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

export function itemListJsonLd(products: Product[], listName: string, pageUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: listName,
    url: absoluteUrl(pageUrl),
    isPartOf: {
      "@id": `${SITE_URL}/#website`,
    },
    mainEntity: {
      "@type": "ItemList",
      name: listName,
      numberOfItems: products.length,
      itemListElement: products.slice(0, 48).map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(`/product/${product.slug}`),
        name: product.name,
        ...(product.imageUrl ? { image: absoluteUrl(product.imageUrl) } : {}),
      })),
    },
  };
}

export function productJsonLd(product: Product, brand: Brand) {
  const url = absoluteUrl(`/product/${product.slug}`);
  const currency = brand.currency || "USD";
  const availability =
    product.stock > 0
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock";
  const { minCents, maxCents, count } = productPriceRangeCents(product);
  const brandName = detectProductBrand(product);

  const sharedOfferFields = {
    priceCurrency: currency,
    availability,
    itemCondition: "https://schema.org/NewCondition",
    url,
    seller: {
      "@id": `${SITE_URL}/#organization`,
    },
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingDestination: {
        "@type": "DefinedRegion",
        addressCountry: SITE_COUNTRY_CODE,
      },
    },
  };

  const offers =
    minCents !== maxCents
      ? {
          "@type": "AggregateOffer",
          lowPrice: (minCents / 100).toFixed(2),
          highPrice: (maxCents / 100).toFixed(2),
          offerCount: count,
          ...sharedOfferFields,
        }
      : {
          "@type": "Offer",
          price: (minCents / 100).toFixed(2),
          ...sharedOfferFields,
        };

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.name,
    description:
      product.description?.trim() ||
      `Buy authentic ${product.name} (${product.category}) online in Lebanon at Strive.`,
    sku: product.slug,
    category: product.category,
    url,
    ...(product.imageUrl ? { image: [absoluteUrl(product.imageUrl)] } : {}),
    brand: {
      "@type": "Brand",
      name: brandName,
    },
    offers,
  };
}

export function buildShopSeoCopy(
  groups: CatalogGroup[],
  activeTerms: { group: CatalogGroup; term: CatalogGroup["terms"][number] }[],
  productCount: number,
  searchQuery?: string,
) {
  if (searchQuery) {
    return {
      title: `Search: ${searchQuery}`,
      heading: `Search: “${searchQuery}”`,
      description: truncateMeta(
        `Browse ${productCount} authentic supplement${productCount === 1 ? "" : "s"} matching "${searchQuery}" at Strive Lebanon. Cash on delivery or Wish transfer nationwide.`,
      ),
      canonical: "/shop",
      indexable: false,
    };
  }

  if (activeTerms.length === 1) {
    const [{ group, term }] = activeTerms;
    const isBrand =
      group.slug.toLowerCase().includes("brand") || group.name.toLowerCase().includes("brand");
    const title = isBrand
      ? `${term.name} Supplements in Lebanon`
      : `Buy ${term.name} in Lebanon`;
    const description = truncateMeta(
      `Shop ${productCount} authentic ${term.name} supplement${productCount === 1 ? "" : "s"} in Lebanon at Strive. Stocked fresh with fast delivery across Lebanon — pay cash on delivery or by Wish transfer.`,
    );
    return {
      title,
      heading: term.name,
      description,
      canonical: `/shop?${group.slug}=${term.slug}`,
      indexable: true,
    };
  }

  if (activeTerms.length > 1) {
    const joined = activeTerms.map((entry) => entry.term.name).join(" · ");
    return {
      title: `${joined} Supplements in Lebanon`,
      heading: joined,
      description: truncateMeta(
        `Explore ${productCount} authentic ${joined} supplement${productCount === 1 ? "" : "s"} in Lebanon at Strive. Cash on delivery or Wish transfer across Lebanon.`,
      ),
      canonical: "/shop",
      indexable: false,
    };
  }

  const highlightNames = groups
    .flatMap((group) => group.terms.slice(0, 2).map((term) => term.name))
    .slice(0, 4);
  const highlightText =
    highlightNames.length > 0
      ? highlightNames.join(", ")
      : "whey protein, creatine, pre-workout, and daily essentials";

  return {
    title: "Shop All Supplements in Lebanon",
    heading: "Shop Supplements",
    description: truncateMeta(
      `Browse ${productCount} authentic gym supplements in Lebanon at Strive — including ${highlightText}. Fast nationwide delivery with cash on delivery or Wish transfer.`,
    ),
    canonical: "/shop",
    indexable: true,
  };
}
