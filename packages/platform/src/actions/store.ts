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

export async function placeOrder(input: {
  phone: string;
  city: string;
  address: string;
  notes: string;
  paymentMethod: "cash" | "transfer";
  items: OrderItemInput[];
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
  });

  if (error || !data) {
    return { error: readable(error) ?? "Could not place the order.", orderId: null };
  }

  const orderId = data as string;
  scheduleOrderNotification(() => getOrder(orderId));

  updateTag(catalogCacheTag());
  revalidatePath("/", "layout");
  revalidatePath("/shop");
  revalidatePath("/product/[slug]", "page");
  revalidatePath("/dashboard/orders");
  revalidatePath("/account");
  return { error: null, orderId };
}

export async function placeGuestOrder(input: {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  notes: string;
  paymentMethod: "cash" | "transfer";
  items: OrderItemInput[];
}) {
  if (!isSupabaseConfigured()) {
    return { error: "Connect Supabase before taking orders.", orderId: null };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_guest_order", {
    p_brand_slug: brandSlug,
    p_customer_name: input.fullName,
    p_customer_email: input.email,
    p_phone: input.phone,
    p_city: input.city,
    p_address: input.address,
    p_notes: input.notes,
    p_payment_method: input.paymentMethod,
    p_items: input.items,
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
  return { error: null, orderId };
}
