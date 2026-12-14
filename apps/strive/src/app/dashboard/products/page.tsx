import { Icon, ProductTable } from "@repo/dashboard";
import { deleteProduct } from "@repo/platform/actions/admin";
import { getBrand, getProducts } from "@/lib/data";
import Link from "next/link";

export default async function ProductsPage() {
  const [brand, products] = await Promise.all([getBrand(), getProducts({ includeHidden: true })]);

  return (
    <>
      <div className="cms-head">
        <div>
          <h1>Products</h1>
          <p>Edit a product in place, or delete it from the row.</p>
        </div>
        <Link className="cms-btn" href="/dashboard/products/new">
          <Icon name="plus" />
          New product
        </Link>
      </div>
      <ProductTable products={products} currency={brand.currency} deleteAction={deleteProduct} />
    </>
  );
}
