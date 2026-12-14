import { ProductForm } from "@repo/dashboard";
import { saveProduct } from "@repo/platform/actions/admin";
import { getCatalogGroups, getOptionGroups } from "@/lib/data";
import Link from "next/link";

export default async function NewProductPage() {
  const [groups, optionGroups] = await Promise.all([getCatalogGroups(), getOptionGroups()]);

  return (
    <>
      <div className="cms-head">
        <div>
          <Link className="cms-back" href="/dashboard/products">
            Products
          </Link>
          <h1>New product</h1>
          <p>Details, lists, and the choices shoppers see.</p>
        </div>
      </div>
      <div className="cms-card">
        <ProductForm action={saveProduct} redirectTo="/dashboard/products" groups={groups} optionGroups={optionGroups} />
      </div>
    </>
  );
}
