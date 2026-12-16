import { HeroSlider, type HeroSlide } from "@/components/hero-slider";
import { JsonLd } from "@/components/json-ld";
import { ProductCard } from "@/components/product-card";
import { catalogImages, lifestyleImages } from "@/lib/catalog";
import { getBrand, getCatalogGroups, getProducts } from "@/lib/data";
import { houses, productsInHouse } from "@/lib/houses";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  itemListJsonLd,
  organizationJsonLd,
  productAltText,
  termAltText,
  websiteJsonLd,
} from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: { absolute: DEFAULT_TITLE },
  description: DEFAULT_DESCRIPTION,
  alternates: {
    canonical: "/",
    languages: {
      "en-LB": "/",
      "x-default": "/",
    },
  },
  openGraph: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: "/",
  },
  twitter: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
};

const ticker =
  "Applied Nutrition  ·  Rule One  ·  MuscleTech  ·  Whey Protein  ·  Pre-Workout  ·  Creatine  ·  Lebanon Delivery  ·  Cash on Delivery  ·  Wish Transfer  ·  ";

export default async function HomePage() {
  const [brand, products, groups] = await Promise.all([getBrand(), getProducts(), getCatalogGroups()]);
  const homeGroups = groups
    .map((group) => {
      const featured = group.terms.filter((term) => term.featured);
      return { ...group, terms: featured.length > 0 ? featured : group.terms };
    })
    .filter((group) => group.terms.length > 0);
  const chosen = products.filter((product) => product.featured);
  const featuredProducts = chosen.length > 0 ? chosen : products.slice(0, 8);
  const leadGroup = homeGroups[0];
  const bannerTerm = leadGroup?.terms[0];
  const bannerProduct = bannerTerm
    ? products.find((product) =>
        product.terms?.some((term) => term.groupSlug === leadGroup.slug && term.slug === bannerTerm.slug),
      )
    : productsInHouse(products, "applied-nutrition").find((product) => product.slug === "an-iso-xp") ??
      productsInHouse(products, "applied-nutrition")[0];
  const creatineGroup = groups.find((group) =>
    group.terms.some((term) => term.slug.includes("creatine") || term.name.toLowerCase().includes("creatine")),
  );
  const creatineTerm = creatineGroup?.terms.find(
    (term) => term.slug.includes("creatine") || term.name.toLowerCase().includes("creatine"),
  );
  const creatineProduct = products.find(
    (product) =>
      product.slug.includes("creatine") ||
      product.name.toLowerCase().includes("creatine") ||
      product.category.toLowerCase().includes("creatine"),
  );
  const creatineHref =
    creatineGroup && creatineTerm
      ? `/shop?${creatineGroup.slug}=${creatineTerm.slug}`
      : creatineProduct
        ? `/product/${creatineProduct.slug}`
        : "/shop";

  const slides: HeroSlide[] = [
    {
      id: "slide-training",
      tabLabel: "Training",
      kicker: "Performance Nutrition · Lebanon",
      title: "Fuel every rep.",
      description:
        "Authentic whey protein, pre-workouts, creatine, and daily essentials delivered across Lebanon. Pay cash on delivery or by Wish transfer.",
      ctaLabel: "Shop the line",
      ctaHref: "/shop",
      secondaryLabel: homeGroups[0]?.name ? `Explore ${homeGroups[0].name}` : "Explore brands",
      secondaryHref: "#brands",
      imageUrl: lifestyleImages.hero,
      imageAlt: "Modern gym training floor and chrome dumbbell rack — Strive Performance Nutrition Lebanon",
    },
    {
      id: "slide-strength",
      tabLabel: "Strength",
      kicker: "Strength & Output",
      title: "Build pure power.",
      description:
        "Sealed creatine monohydrate and proven performance formulas from trusted global supplement brands — stocked fresh in Lebanon.",
      ctaLabel: "Shop strength",
      ctaHref: "/shop",
      secondaryLabel: "View all formulas",
      secondaryHref: "/shop",
      imageUrl: lifestyleImages.lift,
      imageAlt: "Athlete pressing a barbell overhead during strength training — Strive supplements Lebanon",
    },
    {
      id: "slide-recovery",
      tabLabel: "Recovery",
      kicker: "Daily Recovery",
      title: "Recover and grow.",
      description:
        "Fast-digesting whey isolates, essential aminos, and daily micronutrients delivered to your door in Lebanon with zero online card fees.",
      ctaLabel: "Build your stack",
      ctaHref: "/shop",
      secondaryLabel: "Why creatine works",
      secondaryHref: "#creatine-science",
      imageUrl: lifestyleImages.floor,
      imageAlt: "Athlete gripping heavy dumbbells for recovery and muscle growth — Strive Lebanon",
    },
  ];

  return (
    <>
      <JsonLd
        data={[
          organizationJsonLd(),
          websiteJsonLd(),
          itemListJsonLd(featuredProducts, "Featured Sports Supplements in Lebanon", "/"),
        ]}
      />

      <HeroSlider slides={slides} />

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          <p>{ticker.repeat(4)}</p>
          <p>{ticker.repeat(4)}</p>
        </div>
      </div>

      {featuredProducts.length > 0 ? (
        <section className="page tight">
          <div className="section-head">
            <div>
              <p className="eyebrow">Featured</p>
              <h2>In stock now</h2>
            </div>
            <Link href="/shop">All products →</Link>
          </div>
          <div className="product-grid">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} currency={brand.currency} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="brand-banner" id="brands">
        <div className="brand-banner-copy">
          <p className="eyebrow">On the counter</p>
          <h2>{bannerTerm?.name ?? "Applied Nutrition"}</h2>
          <p>
            {bannerTerm
              ? `${bannerTerm.name} is stocked and ready to ship. Authentic tubs packed fresh after you confirm your order.`
              : "Critical Whey, ISO-XP isolate, ABE pre-workout, and creatine. Authentic tubs packed fresh after you confirm."}
          </p>
          <Link
            className="dark-button"
            href={bannerTerm && leadGroup ? `/shop?${leadGroup.slug}=${bannerTerm.slug}` : "/shop"}
          >
            Shop {bannerTerm?.name ?? "Applied Nutrition"} →
          </Link>
        </div>
        <Link
          href={
            bannerProduct
              ? `/product/${bannerProduct.slug}`
              : bannerTerm
                ? `/shop?${leadGroup.slug}=${bannerTerm.slug}`
                : "/shop"
          }
          className="brand-banner-photo"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={bannerTerm?.imageUrl || bannerProduct?.imageUrl || houses[0].image}
            alt={termAltText(bannerTerm?.name ?? "Applied Nutrition", leadGroup?.name ?? "Brands")}
            loading="lazy"
            decoding="async"
          />
        </Link>
      </section>

      {homeGroups.map((group, index) => (
        <section key={group.id} className="page tight">
          <div className="section-head">
            <div>
              <p className="eyebrow">Browse by</p>
              <h2>{group.name}</h2>
            </div>
            <Link href="/shop">All products →</Link>
          </div>
          {index === 0 ? (
            <div className="house-grid">
              {group.terms.map((term) => {
                const sample = products.find((product) =>
                  product.terms?.some((item) => item.groupSlug === group.slug && item.slug === term.slug),
                );
                return (
                  <Link key={term.id} href={`/shop?${group.slug}=${term.slug}`} className="house-card">
                    <div className="house-card-media">
                      {term.imageUrl || sample?.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={term.imageUrl || sample?.imageUrl || ""}
                          alt={termAltText(term.name, group.name)}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : null}
                    </div>
                    <div className="house-card-body">
                      <div>
                        <strong>{term.name}</strong>
                        <span>Shop {group.name.toLowerCase()}</span>
                      </div>
                      <span className="house-card-arrow" aria-hidden="true">
                        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                          <path
                            d="M3.5 8h9M8.75 4.25 12.5 8l-3.75 3.75"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="category-rail">
              {group.terms.map((term) => {
                const sample = products.find((product) =>
                  product.terms?.some((item) => item.groupSlug === group.slug && item.slug === term.slug),
                );
                return (
                  <Link key={term.id} href={`/shop?${group.slug}=${term.slug}`} className="category-card">
                    <div className="category-card-media">
                      {term.imageUrl || sample?.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={term.imageUrl || sample?.imageUrl || ""}
                          alt={termAltText(term.name, group.name)}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : null}
                    </div>
                    <div className="category-card-label">
                      <span>{term.name}</span>
                      <i aria-hidden="true">→</i>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      ))}

      <section className="science-section" id="creatine-science">
        <div className="science-media">
          <Link
            href={creatineProduct ? `/product/${creatineProduct.slug}` : creatineHref}
            className="science-photo"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={creatineProduct?.imageUrl || catalogImages["creatine-monohydrate"]}
              alt={
                creatineProduct
                  ? productAltText(creatineProduct)
                  : "Creatine Monohydrate supplement powder available in Lebanon at Strive"
              }
              loading="lazy"
              decoding="async"
            />
            {creatineProduct ? <span className="science-photo-pill">{creatineProduct.name}</span> : null}
          </Link>
          <div className="science-callout">
            <span className="science-callout-tag">ISSN Position Stand</span>
            <strong>#1 Most Researched Sports Supplement</strong>
            <p>Backed by decades of human clinical trials for strength, power output, and cellular recovery.</p>
          </div>
        </div>

        <div className="science-copy">
          <p className="eyebrow">Supplement Science · Creatine Monohydrate</p>
          <h2>The most proven formula in sports nutrition.</h2>
          <p className="science-lead">
            Creatine monohydrate saturates muscle phosphocreatine stores so your body regenerates ATP faster during
            heavy lifts and sprints — helping you push more reps, recover quicker between sets, and build lean mass
            consistently.
          </p>

          <div className="science-stats">
            <article className="science-stat">
              <strong>3–5g</strong>
              <span>Daily dose</span>
              <p>One simple scoop every day. Consistency beats timing.</p>
            </article>
            <article className="science-stat">
              <strong>+5–15%</strong>
              <span>Strength &amp; power</span>
              <p>Documented gains in maximal strength and sprint work.</p>
            </article>
            <article className="science-stat">
              <strong>500+</strong>
              <span>Clinical studies</span>
              <p>Peer-reviewed evidence confirming safety and efficacy.</p>
            </article>
          </div>

          <ul className="science-facts">
            <li>
              <b>No loading needed</b>
              <span>5g daily saturates muscle stores in 3–4 weeks — loading is optional.</span>
            </li>
            <li>
              <b>Cellular hydration</b>
              <span>Pulls water into muscle cells to support performance and recovery — stay hydrated.</span>
            </li>
            <li>
              <b>Safe year-round</b>
              <span>Zero cycling required for healthy athletes across training and rest days.</span>
            </li>
          </ul>

          <div className="science-actions">
            <Link className="lime-button" href={creatineHref}>
              Shop Creatine →
            </Link>
            <Link className="ghost-button" href="/shop">
              Browse all formulas
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
