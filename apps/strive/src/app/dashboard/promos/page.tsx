import { getBrandPromoCodes } from "@/lib/data";
import { PromoManager } from "@repo/dashboard";
import { deletePromoCode, savePromoCode, togglePromoCode } from "@repo/platform/actions/admin";

export default async function DashboardPromosPage() {
  const promos = await getBrandPromoCodes();
  return (
    <>
      <div className="cms-head">
        <div>
          <h1>Promo codes</h1>
          <p>Create, edit, or expire cart-wide discount codes for checkout.</p>
        </div>
      </div>
      <PromoManager
        promos={promos}
        saveAction={savePromoCode}
        toggleAction={togglePromoCode}
        deleteAction={deletePromoCode}
      />
    </>
  );
}
