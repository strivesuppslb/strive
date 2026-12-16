"use server";

import { revalidatePath } from "next/cache";
import { getSessionProfile } from "../data";
import { createClient } from "../supabase/server";

function readable(error: { message: string } | null, fallback: string) {
  if (!error) return null;
  const message = error.message.replace(/^.*ERROR:\s*/i, "").trim();
  if (/enter a name|not allowed/i.test(message)) return message;
  return fallback;
}

export async function updateMyName(fullName: string) {
  const profile = await getSessionProfile();
  if (!profile) return { error: "Sign in first." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("rename_user", {
    p_user_id: profile.id,
    p_full_name: fullName,
  });
  if (error) return { error: readable(error, "Could not save your name.") };

  revalidatePath("/account");
  revalidatePath("/");
  return { error: null };
}

export async function updateMyPassword(password: string) {
  if (password.length < 8) return { error: "Use at least 8 characters." };

  const profile = await getSessionProfile();
  if (!profile) return { error: "Sign in first." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { error: null };
}

export async function saveMyAddress(input: {
  label?: string;
  phone: string;
  city: string;
  address: string;
  notes?: string;
  isDefault?: boolean;
}) {
  const profile = await getSessionProfile();
  if (!profile) return { error: "Sign in first.", addressId: null };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_customer_address", {
    p_phone: input.phone,
    p_city: input.city,
    p_address: input.address,
    p_label: input.label ?? "",
    p_notes: input.notes ?? "",
    p_is_default: input.isDefault ?? true,
  });

  if (error || !data) {
    const message = error?.message.replace(/^.*ERROR:\s*/i, "").trim();
    return {
      error: message && message.length <= 160 ? message : "Could not save address.",
      addressId: null,
    };
  }

  revalidatePath("/checkout");
  revalidatePath("/account");
  return { error: null, addressId: data as string };
}

export async function deleteMyAddress(id: string) {
  const profile = await getSessionProfile();
  if (!profile) return { error: "Sign in first." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("customer_addresses")
    .delete()
    .eq("id", id)
    .eq("user_id", profile.id);

  if (error) return { error: "Could not remove address." };

  revalidatePath("/checkout");
  revalidatePath("/account");
  return { error: null };
}
