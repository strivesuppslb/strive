"use server";

import { revalidatePath } from "next/cache";
import { brandSlug, isSupabaseConfigured } from "../config";
import { createClient } from "../supabase/server";

function readable(error: { message: string } | null) {
  if (!error) return null;
  const message = error.message.replace(/^.*ERROR:\s*/i, "").trim();
  if (message.length > 240) return "Could not place the order.";
  return message;
}

export async function placeOrder(input: {
  phone: string;
  city: string;
  address: string;
  notes: string;
  paymentMethod: "cash" | "transfer";
  items: { productId: string; quantity: number; options?: { group: string; value: string }[] }[];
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

  revalidatePath("/dashboard/orders");
  revalidatePath("/account");
  return { error: null, orderId: data as string };
}
