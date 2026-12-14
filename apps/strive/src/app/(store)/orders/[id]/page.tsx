import { getBrand, getOrder, getSessionProfile } from "@/lib/data";
import { formatMoney, paymentLabel, statusLabel } from "@repo/commerce";
import { notFound } from "next/navigation";
import Link from "next/link";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, brand, profile] = await Promise.all([getOrder(id), getBrand(), getSessionProfile()]);
  if (!order || !profile) notFound();

  return (
    <section className="page">
      <p className="eyebrow">Order {order.id.slice(0, 8).toUpperCase()}</p>
      <h1>{statusLabel(order.status)}</h1>
      <p className="lede">
        {paymentLabel(order.paymentMethod)}. Nothing was charged on this site.
        {order.paymentMethod === "transfer" ? ` ${brand.transferInstructions}` : " Have the cash ready for delivery."}
      </p>
      <div className="order-list">
        <article>
          <p>{order.customerName} · {order.phone}</p>
          <p>{order.address}, {order.city}</p>
          <ul>
            {order.items.map((item) => (
              <li key={item.id}>
                {item.quantity}× {item.productName} · {formatMoney(item.unitPriceCents * item.quantity, brand.currency)}
              </li>
            ))}
          </ul>
          <strong>{formatMoney(order.totalCents, brand.currency)}</strong>
        </article>
      </div>
      <Link className="ghost-button" href="/account">All orders</Link>
    </section>
  );
}
