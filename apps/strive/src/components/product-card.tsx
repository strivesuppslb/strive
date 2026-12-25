import { productAltText } from "@/lib/seo";
import { formatMoney, type Product } from "@repo/commerce";
import Link from "next/link";

export function ProductCard({ product, currency }: { product: Product; currency: string }) {
  const soldOut = product.stock < 1;
  return (
    <Link href={`/product/${product.slug}`} className="product-card" data-out={soldOut || undefined}>
      <div className="product-art">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={productAltText(product)}
            loading="lazy"
            decoding="async"
          />
        ) : null}
        <span>{product.category}</span>
      </div>
      <div className="product-copy">
        <h3>{product.name}</h3>
        <p className="product-blurb">{product.description}</p>
        <div className="product-meta">
          <strong>{formatMoney(product.priceCents, currency)}</strong>
          <span data-out={soldOut || undefined}>{soldOut ? "Out of stock" : "View →"}</span>
        </div>
      </div>
    </Link>
  );
}
