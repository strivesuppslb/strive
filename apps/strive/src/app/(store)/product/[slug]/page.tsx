import { AddToCart } from "@/components/add-to-cart";
import { ProductCard } from "@/components/product-card";
import { getBrand, getProduct, getProducts } from "@/lib/data";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  return { title: product ? `${product.name} · Strive` : "Strive" };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [product, brand, products] = await Promise.all([getProduct(slug), getBrand(), getProducts()]);
  if (!product) notFound();
  const related = products.filter((item) => item.id !== product.id).slice(0, 4);

  return (
    <section className="page">
      <p className="crumb">
        <Link href="/shop">Shop</Link>
        <span>/</span>
        <Link
          href={
            product.terms?.[0]
              ? `/shop?${product.terms[0].groupSlug}=${product.terms[0].slug}`
              : "/shop"
          }
        >
          {product.terms?.[0]?.name ?? product.category}
        </Link>
      </p>
      <div className="product-page">
        <div className="product-stage">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt={product.name} />
          ) : null}
          <span>{product.category}</span>
        </div>
        <div className="buy-panel">
          <p className="eyebrow">{product.category}</p>
          <h1>{product.name}</h1>
          <p className="lede">{product.description}</p>
          <p className="quiet">{product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}</p>
          <AddToCart product={product} currency={brand.currency} />
          <ul className="spec-list">
            <li>Cash on delivery or bank transfer</li>
            <li>Price is confirmed when the order is placed</li>
            <li>Receipts go to @strive.supps</li>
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
