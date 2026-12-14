export type MenuSearchProduct = {
  slug: string;
  name: string;
  category: string;
  description: string;
  priceCents: number;
  imageUrl: string | null;
};

export function searchProducts(products: MenuSearchProduct[], query: string, limit = 8) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];

  const ranked = products.flatMap((product) => {
    const name = product.name.toLowerCase();
    const category = product.category.toLowerCase();
    const description = product.description.toLowerCase();
    const score = name.startsWith(needle)
      ? 3
      : name.includes(needle)
        ? 2
        : category.includes(needle)
          ? 1
          : description.includes(needle)
            ? 0
            : -1;
    return score < 0 ? [] : [{ product, score }];
  });

  ranked.sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name));
  return ranked.slice(0, limit).map((item) => item.product);
}
