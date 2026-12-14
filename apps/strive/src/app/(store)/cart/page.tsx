import { CartView } from "@/components/cart-view";
import { getBrand } from "@/lib/data";

export default async function CartPage() {
  const brand = await getBrand();
  return (
    <section className="page">
      <CartView currency={brand.currency} />
    </section>
  );
}
