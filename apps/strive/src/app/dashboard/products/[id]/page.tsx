import { DeleteProductButton, ProductForm } from "@repo/dashboard";
import { deleteProduct, saveProduct } from "@repo/platform/actions/admin";
import { getCatalogGroups, getOptionGroups, getProductById } from "@/lib/data";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, groups, optionGroups] = await Promise.all([
    getProductById(id),
    getCatalogGroups(),
    getOptionGroups(),
  ]);
  if (!product) notFound();

  return (
    <>
      <div className="cms-head">
        <div>
          <Link className="cms-back" href="/dashboard/products">
            Products
          </Link>
          <h1>Edit product</h1>
          <p>Details, lists, and the choices shoppers see.</p>
        </div>
        <DeleteProductButton action={deleteProduct.bind(null, product.id)} />
      </div>
      <div className="cms-card">
        <ProductForm product={product} action={saveProduct} groups={groups} optionGroups={optionGroups} />
      </div>
    </>
  );
}
