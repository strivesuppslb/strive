import { CheckoutForm } from "@/components/checkout-form";
import { isSupabaseConfigured } from "@/lib/config";
import { getBrand, getSessionProfile } from "@/lib/data";

export default async function CheckoutPage() {
  const [brand, profile] = await Promise.all([getBrand(), getSessionProfile()]);
  return (
    <section className="page">
      <CheckoutForm profile={profile} brand={brand} configured={isSupabaseConfigured()} />
    </section>
  );
}
