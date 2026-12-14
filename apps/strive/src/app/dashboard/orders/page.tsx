import { OrderTable } from "@repo/dashboard";
import { updateOrderStatus } from "@repo/platform/actions/admin";
import { getBrand, getBrandOrders } from "@/lib/data";

export default async function OrdersPage() {
  const [brand, orders] = await Promise.all([getBrand(), getBrandOrders()]);

  return (
    <>
      <div className="cms-head">
        <div>
          <h1>Orders</h1>
          <p>Cash and transfer orders land here. Update the status as you pack them.</p>
        </div>
      </div>
      <OrderTable orders={orders} currency={brand.currency} updateStatus={updateOrderStatus} />
    </>
  );
}
