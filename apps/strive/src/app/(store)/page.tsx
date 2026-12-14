import { ProductCard } from "@/components/product-card";
import { lifestyleImages } from "@/lib/catalog";
import { getBrand, getCatalogGroups, getProducts } from "@/lib/data";
import { houses, productsInHouse } from "@/lib/houses";
import Link from "next/link";

const ticker =
  "Applied Nutrition  ·  Rule One  ·  MuscleTech  ·  Protein  ·  Pre-workout  ·  Creatine  ·  Cash on delivery  ·  ";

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
  const spotlight = featuredProducts[0] ?? products[0];
  const leadGroup = homeGroups[0];
  const bannerTerm = leadGroup?.terms[0];
  const bannerProduct = bannerTerm
    ? products.find((product) =>
        product.terms?.some((term) => term.groupSlug === leadGroup.slug && term.slug === bannerTerm.slug),
      )
    : productsInHouse(products, "applied-nutrition").find((product) => product.slug === "an-iso-xp") ??
      productsInHouse(products, "applied-nutrition")[0];

  return (
    <>
      <section className="hero">
        <div className="hero-bg" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lifestyleImages.hero} alt="" />
        </div>
        <div className="hero-copy">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hero-mark" src="/brand/strive-logo.jpg" alt="Strive" />
          <p className="eyebrow">Performance nutrition</p>
          <h1>{brand.tagline}</h1>
          <p>
            Protein, pre-workout, creatine, and the daily basics. Built for hard sessions, packed after you pay.
          </p>
          <div className="hero-actions">
            <Link className="lime-button" href="/shop">
              Shop
            </Link>
            <a className="ghost-button" href="#brands">
              {homeGroups[0]?.name ?? "The brands"}
            </a>
          </div>
        </div>
        {spotlight ? (
          <Link href={`/product/${spotlight.slug}`} className="hero-card">
            <div className="hero-card-photo">
              {spotlight.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={spotlight.imageUrl} alt="" />
              ) : null}
            </div>
            <div>
              <span>{spotlight.category}</span>
              <strong>{spotlight.name}</strong>
              <em>Open the formula</em>
            </div>
          </Link>
        ) : null}
      </section>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          <p>{ticker.repeat(4)}</p>
          <p>{ticker.repeat(4)}</p>
        </div>
      </div>

      <section className="brand-banner" id="brands">
        <div className="brand-banner-copy">
          <p className="eyebrow">On the counter</p>
          <h2>{bannerTerm?.name ?? "Applied Nutrition"}</h2>
          <p>
            {bannerTerm
              ? `${bannerTerm.name} is on the home page. The same products, packed here after you pay.`
              : "Critical Whey, ISO-XP isolate, ABE pre-workout, and creatine. The same tubs, packed here after you pay."}
          </p>
          <Link
            className="lime-button"
            href={bannerTerm && leadGroup ? `/shop?${leadGroup.slug}=${bannerTerm.slug}` : "/shop"}
          >
            Shop {bannerTerm?.name ?? "Applied Nutrition"}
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
          <img src={bannerTerm?.imageUrl || bannerProduct?.imageUrl || houses[0].image} alt={bannerTerm?.name ?? "Applied Nutrition"} />
        </Link>
      </section>

      {homeGroups.map((group, index) => (
        <section key={group.id} className="page tight">
          <div className="section-head">
            <div>
              <p className="eyebrow">Featured</p>
              <h2>{group.name}</h2>
            </div>
            <Link href="/shop">All products</Link>
          </div>
          {index === 0 ? (
            <div className="house-grid">
              {group.terms.map((term) => {
                const sample = products.find((product) =>
                  product.terms?.some((item) => item.groupSlug === group.slug && item.slug === term.slug),
                );
                return (
                  <Link key={term.id} href={`/shop?${group.slug}=${term.slug}`} className="house-card">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={term.imageUrl || sample?.imageUrl || ""} alt="" />
                    <div>
                      <strong>{term.name}</strong>
                      <span>Shop {group.name.toLowerCase()}</span>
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
                    {term.imageUrl || sample?.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={term.imageUrl || sample?.imageUrl || ""} alt="" />
                    ) : null}
                    <span>{term.name}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      ))}

      {featuredProducts.length > 0 ? (
        <section className="page tight">
          <div className="section-head">
            <div>
              <p className="eyebrow">Featured</p>
              <h2>In stock now</h2>
            </div>
            <Link href="/shop">All products</Link>
          </div>
          <div className="product-grid">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} currency={brand.currency} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="editorial">
        <div className="editorial-photos">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lifestyleImages.lift} alt="Athlete training" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lifestyleImages.barbell} alt="Barbell on the floor" />
        </div>
        <div className="editorial-copy">
          <p className="eyebrow">The brand</p>
          <h2>Black kit. Lime energy. No card checkout.</h2>
          <p>
            Strive is a small supplement counter for people who already train. You choose the stack, we confirm the
            order, and you pay in cash when it arrives or by transfer before we pack it.
          </p>
          <ul>
            <li>Protein for the shake after training</li>
            <li>Creatine, aminos, and a daily multivitamin</li>
            <li>Receipts go to @strive.supps on Instagram</li>
          </ul>
          <Link className="lime-button" href="/shop">
            Build a stack
          </Link>
        </div>
      </section>
    </>
  );
}
