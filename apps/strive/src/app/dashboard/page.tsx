import { BrandSettingsForm } from "@repo/dashboard";
import { updateBrandCopy } from "@repo/platform/actions/admin";
import { getBrand, getBrandOrders, getProducts } from "@/lib/data";

export default async function DashboardHome() {
  const [brand, products, orders] = await Promise.all([
    getBrand(),
    getProducts({ includeHidden: true }),
    getBrandOrders(),
  ]);
  const openOrders = orders.filter((order) => order.status === "pending" || order.status === "confirmed").length;

  return (
    <>
      <div className="cms-head">
        <div>
          <h1>Overview</h1>
          <p>Catalog, orders, and customers for this store.</p>
        </div>
      </div>
      <div className="cms-stats">
        <div className="cms-stat">
          <span>Products</span>
          <strong>{products.length}</strong>
        </div>
        <div className="cms-stat">
          <span>Open orders</span>
          <strong>{openOrders}</strong>
        </div>
        <div className="cms-stat">
          <span>Orders</span>
          <strong>{orders.length}</strong>
        </div>
      </div>
      <BrandSettingsForm
        tagline={brand.tagline}
        transferInstructions={brand.transferInstructions}
        action={updateBrandCopy}
      />
    </>
  );
}
