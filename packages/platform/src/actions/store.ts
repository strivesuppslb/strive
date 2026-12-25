"use server";

import { cookies } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { brandSlug, isSupabaseConfigured } from "../config";
import { catalogCacheTag, getBrand, getGuestOrder, getOrder } from "../data";
import { sendNewOrderNotification } from "../order-email";
import { createClient } from "../supabase/server";

type OrderItemInput = {
  productId: string;
  quantity: number;
  options?: { group: string; value: string }[];
};

function readable(error: { message: string } | null) {
  if (!error) return null;
  const message = error.message.replace(/^.*ERROR:\s*/i, "").trim();
  if (message.length > 240) return "Could not place the order.";
  return message;
}

function scheduleOrderNotification(loadOrder: () => Promise<Awaited<ReturnType<typeof getOrder>>>) {
  after(async () => {
    try {
      const [brand, order] = await Promise.all([getBrand(), loadOrder()]);
      if (!order) {
        console.warn("[order-email] Order could not be loaded for notification.");
        return;
      }
      await sendNewOrderNotification({ brand, order });
    } catch (error) {
      console.error("[order-email] Failed to send order notification:", error);
    }
  });
}

export async function validatePromoCode(code: string): Promise<{
  valid: boolean;
  code?: string;
  discountPercent?: number;
  expiresAt?: string | null;
  error?: string;
}> {
  if (!isSupabaseConfigured()) {
    return { valid: false, error: "Connect Supabase to use promo codes." };
  }

  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, error: "Enter a promo code." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("validate_promo_code", {
    p_brand_slug: brandSlug,
    p_code: normalized,
  });

  if (error || !data || typeof data !== "object") {
    return { valid: false, error: "Could not check promo code." };
  }

  const result = data as {
    valid?: boolean;
    code?: string;
    discountPercent?: number;
    expiresAt?: string | null;
    error?: string;
  };

  if (!result.valid || !result.code || typeof result.discountPercent !== "number") {
    return { valid: false, error: result.error ?? "Invalid promo code." };
  }

  return {
    valid: true,
    code: result.code,
    discountPercent: result.discountPercent,
    expiresAt: result.expiresAt ?? null,
  };
}

export async function placeOrder(input: {
  phone: string;
  city: string;
  address: string;
  notes: string;
  paymentMethod: "cash" | "transfer";
  items: OrderItemInput[];
  promoCode?: string;
  saveAddress?: boolean;
  addressLabel?: string;
}) {
  if (!isSupabaseConfigured()) {
    return { error: "Connect Supabase before taking orders.", orderId: null };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_brand_slug: brandSlug,
    p_phone: input.phone,
    p_city: input.city,
    p_address: input.address,
    p_notes: input.notes,
    p_payment_method: input.paymentMethod,
    p_items: input.items,
    p_promo_code: input.promoCode?.trim() ? input.promoCode.trim().toUpperCase() : null,
  });

  if (error || !data) {
    return { error: readable(error) ?? "Could not place the order.", orderId: null };
  }

  if (input.saveAddress) {
    await supabase
      .rpc("save_customer_address", {
        p_phone: input.phone,
        p_city: input.city,
        p_address: input.address,
        p_label: input.addressLabel ?? "",
        p_notes: input.notes,
        p_is_default: true,
      })
      .then(() => undefined, () => undefined);
  }

  const orderId = data as string;
  scheduleOrderNotification(() => getOrder(orderId));

  updateTag(catalogCacheTag());
  revalidatePath("/", "layout");
  revalidatePath("/shop");
  revalidatePath("/checkout");
  revalidatePath("/product/[slug]", "page");
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/promos");
  revalidatePath("/account");
  return { error: null, orderId };
}

export async function placeGuestOrder(input: {
  fullName: string;
  email?: string;
  phone: string;
  city: string;
  address: string;
  notes: string;
  paymentMethod: "cash" | "transfer";
  items: OrderItemInput[];
  promoCode?: string;
}) {
  if (!isSupabaseConfigured()) {
    return { error: "Connect Supabase before taking orders.", orderId: null };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_guest_order", {
    p_brand_slug: brandSlug,
    p_customer_name: input.fullName,
    p_customer_email: input.email?.trim() ?? "",
    p_phone: input.phone,
    p_city: input.city,
    p_address: input.address,
    p_notes: input.notes,
    p_payment_method: input.paymentMethod,
    p_items: input.items,
    p_promo_code: input.promoCode?.trim() ? input.promoCode.trim().toUpperCase() : null,
  });

  const payload = data as { orderId?: string; guestToken?: string } | null;
  if (error || !payload?.orderId || !payload?.guestToken) {
    return { error: readable(error) ?? "Could not place the order.", orderId: null };
  }

  const orderId = payload.orderId;
  const guestToken = payload.guestToken;

  const jar = await cookies();
  jar.set(`guest_order_${orderId}`, guestToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  scheduleOrderNotification(() => getGuestOrder(orderId, guestToken));

  updateTag(catalogCacheTag());
  revalidatePath("/", "layout");
  revalidatePath("/shop");
  revalidatePath("/product/[slug]", "page");
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/promos");
  return { error: null, orderId };
}
