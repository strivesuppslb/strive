import { AddToCart } from "@/components/add-to-cart";
import { JsonLd } from "@/components/json-ld";
import { ProductCard } from "@/components/product-card";
import { getBrand, getProduct, getProducts } from "@/lib/data";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  productAltText,
  productJsonLd,
  truncateMeta,
} from "@/lib/seo";
import { formatMoney } from "@repo/commerce";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 300;

export async function generateStaticParams() {
  try {
    const products = await getProducts();
    return products.map((product) => ({ slug: product.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [product, brand] = await Promise.all([getProduct(slug), getBrand()]);

  if (!product) {
    return {
      title: "Product Not Found",
      description: "This supplement is no longer available at Strive Lebanon.",
      robots: { index: false, follow: false },
    };
  }

  const price = formatMoney(product.priceCents, brand.currency);
  const title =
    product.name.length <= 40 ? `${product.name} — Buy in Lebanon` : product.name;
  const fullTitle = `${title} | Strive Lebanon`;
  const stockNote = product.stock > 0 ? "In stock now" : "Currently out of stock";
  const baseCopy = product.description?.trim()
    ? `${product.description.trim()} `
    : `Authentic ${product.category} supplement. `;
  const description = truncateMeta(
    `${baseCopy}${price} · ${stockNote} at Strive Lebanon. Fast delivery across Lebanon with cash on delivery or Wish transfer.`,
  );
  const canonical = `/product/${product.slug}`;
  const alt = productAltText(product);
  const productImage = product.imageUrl ? absoluteUrl(product.imageUrl) : null;

  return {
    title,
    description,
    keywords: [
      product.name,
      `${product.name} Lebanon`,
      `buy ${product.name} Lebanon`,
      `${product.category} Lebanon`,
      "authentic supplements Lebanon",
      "Strive supplements",
    ],
    alternates: {
      canonical,
      languages: {
        "en-LB": canonical,
        "x-default": canonical,
      },
    },
    openGraph: {
      type: "website",
      title: fullTitle,
      description,
      url: canonical,
      ...(productImage
        ? {
            images: [
              {
                url: productImage,
                alt,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      ...(productImage ? { images: [productImage] } : {}),
    },
    other: {
      "product:price:amount": (product.priceCents / 100).toFixed(2),
      "product:price:currency": brand.currency || "USD",
      "product:availability": product.stock > 0 ? "in stock" : "out of stock",
      "product:category": product.category,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [product, brand, products] = await Promise.all([
    getProduct(slug),
    getBrand(),
    getProducts(),
  ]);
  if (!product) notFound();

  const related = products.filter((item) => item.id !== product.id).slice(0, 4);
  const primaryTerm = product.terms?.[0];
  const categoryHref = primaryTerm
    ? `/shop?${primaryTerm.groupSlug}=${primaryTerm.slug}`
    : "/shop";
  const categoryLabel = primaryTerm?.name ?? product.category;

  const breadcrumbs = [
    { name: "Home", url: "/" },
    { name: "Shop", url: "/shop" },
    ...(primaryTerm ? [{ name: primaryTerm.name, url: categoryHref }] : []),
    { name: product.name, url: `/product/${product.slug}` },
  ];

  return (
    <section className="page">
      <JsonLd data={[productJsonLd(product, brand), breadcrumbJsonLd(breadcrumbs)]} />

      <nav className="crumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/shop">Shop</Link>
        <span aria-hidden="true">/</span>
        <Link href={categoryHref}>{categoryLabel}</Link>
      </nav>
      <div className="product-page">
        <div className="product-stage">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={productAltText(product)}
              fetchPriority="high"
              decoding="async"
            />
          ) : null}
          <span>{product.category}</span>
        </div>
        <div className="buy-panel">
          <p className="eyebrow">{product.category}</p>
          <h1>{product.name}</h1>
          <p className="lede">{product.description}</p>
          <p className="stock-pill" data-out={product.stock < 1}>
            {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
          </p>
          <AddToCart product={product} currency={brand.currency} />
          <ul className="spec-list">
            <li>Fast delivery across Lebanon — cash on delivery or Wish transfer</li>
            <li>Price is confirmed when the order is placed</li>
            <li>Authentic sealed tubs from trusted global brands</li>
          </ul>
        </div>
      </div>
      {related.length > 0 ? (
        <div className="related">
          <div className="section-head">
            <h2>Also in the line</h2>
            <Link href="/shop">Shop all</Link>
          </div>
          <div className="product-grid">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} currency={brand.currency} />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
