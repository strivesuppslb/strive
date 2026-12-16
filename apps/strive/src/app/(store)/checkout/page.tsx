import { CheckoutForm } from "@/components/checkout-form";
import { isSupabaseConfigured } from "@/lib/config";
import { getBrand, getMyAddresses, getProducts, getSessionProfile } from "@/lib/data";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Complete your Strive Lebanon supplement order with fast nationwide delivery — pay cash on delivery or by Wish transfer.",
  alternates: { canonical: "/checkout" },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function CheckoutPage() {
  const [brand, profile, products, savedAddresses] = await Promise.all([
    getBrand(),
    getSessionProfile(),
    getProducts(),
    getMyAddresses(),
  ]);
  return (
    <section className="page">
      <CheckoutForm
        profile={profile}
        brand={brand}
        products={products}
        savedAddresses={savedAddresses}
        configured={isSupabaseConfigured()}
      />
    </section>
  );
}
