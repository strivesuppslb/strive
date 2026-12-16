import { BrandSettingsForm } from "@repo/dashboard";
import { formatMoney, formatOrderDate, formatOrderTime, statusLabel } from "@repo/commerce";
import { updateBrandCopy } from "@repo/platform/actions/admin";
import { getBrand, getBrandOrders, getProducts } from "@/lib/data";
import Link from "next/link";

export default async function DashboardHome() {
  const [brand, products, orders] = await Promise.all([
    getBrand(),
    getProducts({ includeHidden: true }),
    getBrandOrders(),
  ]);
  const openOrders = orders.filter((order) => order.status === "pending" || order.status === "confirmed").length;
  const recentOrders = orders.slice(0, 5);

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

      <section className="cms-recent-orders">
        <div className="cms-recent-head">
          <h2>Recent orders</h2>
          <Link href="/dashboard/orders" className="cms-btn-ghost cms-btn-sm">
            View all →
          </Link>
        </div>
        <div className="cms-table-wrap">
          <table className="cms-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={5}>No orders yet.</td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>#{order.id.slice(0, 8).toUpperCase()}</strong>
                    </td>
                    <td className="cms-date-cell">
                      <time dateTime={order.createdAt}>
                        <div>{formatOrderDate(order.createdAt)}</div>
                        <div className="cms-muted">{formatOrderTime(order.createdAt)}</div>
                      </time>
                    </td>
                    <td>
                      <div>{order.customerName}</div>
                      <div className="cms-muted">{order.city}</div>
                    </td>
                    <td>{formatMoney(order.totalCents, brand.currency)}</td>
                    <td>
                      <span
                        className="cms-pill"
                        data-tone={
                          order.status === "confirmed" || order.status === "fulfilled"
                            ? "live"
                            : order.status === "cancelled"
                              ? "off"
                              : undefined
                        }
                      >
                        {statusLabel(order.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <BrandSettingsForm
        tagline={brand.tagline}
        transferInstructions={brand.transferInstructions}
        action={updateBrandCopy}
      />
    </>
  );
}
