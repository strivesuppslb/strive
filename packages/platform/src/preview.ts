import type { Brand, CatalogGroup, Product } from "@repo/commerce";

export type PreviewCatalog = {
  brand: Brand;
  products: Product[];
  images: Record<string, string>;
  groups?: CatalogGroup[];
};

let preview: PreviewCatalog | null = null;

export function setPreviewCatalog(next: PreviewCatalog) {
  preview = next;
}

export function getPreviewCatalog() {
  return preview;
}

export function resolveProductImage(slug: string, imageUrl: string | null) {
  return imageUrl || preview?.images[slug] || null;
}
