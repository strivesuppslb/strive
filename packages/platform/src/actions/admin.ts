"use server";

import { slugify, type OrderStatus } from "@repo/commerce";
import { revalidatePath, updateTag } from "next/cache";
import { brandSlug, hasServiceRole, isSupabaseConfigured } from "../config";
import { catalogCacheTag, getBrand, getBrandUsers, getSessionProfile } from "../data";
import { createAdminClient } from "../supabase/admin";
import { createClient } from "../supabase/server";
import { imageFromForm } from "../images";

type Result = { error: string | null };

function readable(error: { message: string } | null, fallback: string) {
  if (!error) return null;
  if (error.message.includes("products_slug_unique")) return "That slug is already used.";
  const message = error.message.replace(/^.*ERROR:\s*/i, "").trim();
  if (/not allowed|enter a name|unknown role|cannot change/i.test(message)) return message;
  return fallback;
}

async function assertAdmin(): Promise<Result | null> {
  if (!isSupabaseConfigured()) return { error: "Connect Supabase first." };
  const profile = await getSessionProfile();
  const brand = await getBrand();
  if (!profile || profile.role !== "admin" || profile.brandId !== brand.id) {
    return { error: "Admin access only." };
  }
  return null;
}

function refreshStore() {
  updateTag(catalogCacheTag());
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/cart");
  revalidatePath("/product/[slug]", "page");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/products");
  revalidatePath("/dashboard/catalog");
  revalidatePath("/dashboard/users");
  revalidatePath("/dashboard/orders");
}

export async function saveProduct(formData: FormData): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;

  const name = String(formData.get("name") ?? "").trim();
  const slug = slugify(String(formData.get("slug") ?? ""));
  const description = String(formData.get("description") ?? "").trim();
  const termIds = formData.getAll("term").map(String);
  const optionValueIds = formData.getAll("optionValue").map(String);
  const price = Number(String(formData.get("price") ?? "").replace(/[^0-9.]/g, ""));
  const stock = Number(formData.get("stock"));
  const id = String(formData.get("id") ?? "");
  const priceCents = Math.round(price * 100);

  if (name.length < 2 || slug.length < 2 || description.length < 2) {
    return { error: "Name, slug, and description are required." };
  }
  if (!Number.isFinite(priceCents) || priceCents <= 0) return { error: "Enter a valid price." };
  if (!Number.isInteger(stock) || stock < 0) return { error: "Stock must be a whole number." };

  const brand = await getBrand();
  const supabase = await createClient();
  const { data: terms } = termIds.length
    ? await supabase
        .from("catalog_terms")
        .select("id, name, catalog_groups!inner(brand_id)")
        .in("id", termIds)
    : { data: [] };
  const allowedTerms = (terms ?? []).filter((term) => {
    const group = Array.isArray(term.catalog_groups) ? term.catalog_groups[0] : term.catalog_groups;
    return group?.brand_id === brand.id;
  });
  if (allowedTerms.length !== termIds.length) return { error: "Choose list items from this store." };

  let previousUrl: string | null = null;
  if (id) {
    const { data: existing } = await supabase
      .from("products")
      .select("image_url")
      .eq("id", id)
      .eq("brand_id", brand.id)
      .maybeSingle();
    previousUrl = existing?.image_url ?? null;
  }
  const image = await imageFromForm(formData, brand.id, "products", previousUrl);
  if (image.error) return { error: image.error };

  const payload = {
    brand_id: brand.id,
    name,
    slug,
    description,
    category: allowedTerms.map((term) => term.name).join(", ") || "General",
    featured: formData.get("featured") === "on",
    price_cents: priceCents,
    stock,
    image_url: image.url,
    is_active: formData.get("isActive") === "on",
  };

  const query = id
    ? supabase.from("products").update(payload).eq("id", id).eq("brand_id", brand.id).select("id").single()
    : supabase.from("products").insert(payload).select("id").single();
  const { data: saved, error } = await query;
  if (error || !saved) return { error: catalogError(error, "Could not save the product.") };

  await supabase.from("product_terms").delete().eq("product_id", saved.id);
  if (termIds.length > 0) {
    const { error: termError } = await supabase
      .from("product_terms")
      .insert(termIds.map((termId) => ({ product_id: saved.id, term_id: termId })));
    if (termError) return { error: catalogError(termError, "The product was saved, but its lists could not be updated.") };
  }

  const { error: clearError } = await supabase.from("product_option_values").delete().eq("product_id", saved.id);
  if (clearError && !clearError.message.includes("product_option_values")) {
    return { error: "The product was saved, but its options could not be updated." };
  }
  if (optionValueIds.length > 0) {
    const rows = [];
    for (const valueId of optionValueIds) {
      const raw = String(formData.get(`optionPrice:${valueId}`) ?? "").trim();
      let price_cents: number | null = null;
      if (raw) {
        const cents = Math.round(Number(raw.replace(/[^0-9.]/g, "")) * 100);
        if (!Number.isFinite(cents) || cents <= 0) return { error: "Option prices must be greater than zero, or left empty." };
        price_cents = cents;
      }
      rows.push({ product_id: saved.id, value_id: valueId, price_cents });
    }
    const { error: optionError } = await supabase.from("product_option_values").insert(rows);
    if (optionError) return { error: catalogError(optionError, "Choose options that belong to this store.") };
  }

  refreshStore();
  revalidatePath(`/product/${slug}`);
  revalidatePath("/dashboard/catalog");
  return { error: null };
}

async function catalogName(value: string) {
  const name = value.trim();
  if (name.length < 1 || name.length > 60) return null;
  return name;
}

function catalogError(error: { message: string } | null, fallback: string) {
  if (!error) return null;
  if (/image_url|bucket not found|storage/i.test(error.message)) {
    return "Run supabase/migrations/20261016233000_catalog_images.sql in the Supabase SQL editor, then try again.";
  }
  if (/schema cache|does not exist|could not find the table/i.test(error.message)) {
    return "Run supabase/migrations/20261016223000_flexible_catalog.sql in the Supabase SQL editor, then try again.";
  }
  const message = error.message.replace(/^.*ERROR:\s*/i, "").trim();
  return message.length > 0 && message.length < 180 ? message : fallback;
}

export async function createCatalogGroup(name: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const cleaned = await catalogName(name);
  if (!cleaned) return { error: "Enter a list name." };
  const slug = slugify(cleaned);
  if (!slug) return { error: "Use letters or numbers in the list name." };
  const brand = await getBrand();
  const supabase = await createClient();
  const { error } = await supabase.from("catalog_groups").insert({
    brand_id: brand.id,
    name: cleaned,
    slug,
  });
  if (error) return { error: catalogError(error, "Could not add that list.") };
  refreshStore();
  return { error: null };
}

export async function deleteCatalogGroup(id: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const brand = await getBrand();
  const supabase = await createClient();
  const { error } = await supabase.from("catalog_groups").delete().eq("id", id).eq("brand_id", brand.id);
  if (error) return { error: catalogError(error, "Could not delete that list.") };
  refreshStore();
  return { error: null };
}

export async function createCatalogTerm(formData: FormData): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const cleaned = await catalogName(String(formData.get("name") ?? ""));
  if (!cleaned) return { error: "Enter a name." };
  const slug = slugify(cleaned);
  if (!slug) return { error: "Use letters or numbers in the name." };
  const groupId = String(formData.get("groupId") ?? "");
  const brand = await getBrand();
  const supabase = await createClient();
  const { data: group } = await supabase
    .from("catalog_groups")
    .select("id")
    .eq("id", groupId)
    .eq("brand_id", brand.id)
    .maybeSingle();
  if (!group) return { error: "That list does not belong to this store." };
  const image = await imageFromForm(formData, brand.id, "lists");
  if (image.error) return { error: image.error };
  const { error } = await supabase.from("catalog_terms").insert({
    group_id: groupId,
    name: cleaned,
    slug,
    image_url: image.url,
  });
  if (error) return { error: catalogError(error, "Could not add that item.") };
  refreshStore();
  return { error: null };
}

export async function setTermImage(formData: FormData): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const id = String(formData.get("id") ?? "");
  const brand = await getBrand();
  const supabase = await createClient();
  const { data: term, error: readError } = await supabase
    .from("catalog_terms")
    .select("id, image_url, catalog_groups!inner(brand_id)")
    .eq("id", id)
    .maybeSingle();
  if (readError) return { error: catalogError(readError, "Could not save that image.") };
  const group = term ? (Array.isArray(term.catalog_groups) ? term.catalog_groups[0] : term.catalog_groups) : null;
  if (!term || group?.brand_id !== brand.id) return { error: "That item does not belong to this store." };
  const image = await imageFromForm(formData, brand.id, "lists", term.image_url);
  if (image.error) return { error: image.error };
  const { error } = await supabase.from("catalog_terms").update({ image_url: image.url }).eq("id", id);
  if (error) return { error: catalogError(error, "Could not save that image.") };
  refreshStore();
  return { error: null };
}

export async function deleteCatalogTerm(id: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("catalog_terms").delete().eq("id", id);
  if (error) return { error: catalogError(error, "Could not delete that item.") };
  refreshStore();
  return { error: null };
}

export async function setTermFeatured(id: string, featured: boolean): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("catalog_terms").update({ featured }).eq("id", id);
  if (error) return { error: catalogError(error, "Could not update the home page.") };
  refreshStore();
  return { error: null };
}

export async function createOptionGroup(name: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const cleaned = name.trim();
  if (cleaned.length < 1 || cleaned.length > 40) return { error: "Enter an option name." };
  const brand = await getBrand();
  const supabase = await createClient();
  const { error } = await supabase.from("option_groups").insert({ brand_id: brand.id, name: cleaned });
  if (error) return { error: catalogError(error, "Could not add that option.") };
  updateTag(catalogCacheTag());
  revalidatePath("/dashboard/catalog");
  revalidatePath("/dashboard/products");
  return { error: null };
}

export async function deleteOptionGroup(id: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const brand = await getBrand();
  const supabase = await createClient();
  const { error } = await supabase.from("option_groups").delete().eq("id", id).eq("brand_id", brand.id);
  if (error) return { error: "Could not delete that option." };
  refreshStore();
  return { error: null };
}

export async function createOptionValue(groupId: string, name: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const cleaned = name.trim();
  if (cleaned.length < 1 || cleaned.length > 40) return { error: "Enter a value." };
  const brand = await getBrand();
  const supabase = await createClient();
  const { data: group } = await supabase
    .from("option_groups")
    .select("id")
    .eq("id", groupId)
    .eq("brand_id", brand.id)
    .maybeSingle();
  if (!group) return { error: "That option does not belong to this store." };
  const { error } = await supabase.from("option_values").insert({ group_id: groupId, name: cleaned });
  if (error) return { error: catalogError(error, "Could not add that value.") };
  updateTag(catalogCacheTag());
  revalidatePath("/dashboard/catalog");
  return { error: null };
}

export async function deleteOptionValue(id: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("option_values").delete().eq("id", id);
  if (error) return { error: "Could not delete that value." };
  refreshStore();
  return { error: null };
}

export async function deleteProduct(id: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const brand = await getBrand();
  const supabase = await createClient();
  const { error } = await supabase.from("products").delete().eq("id", id).eq("brand_id", brand.id);
  if (error) return { error: "Could not delete the product." };
  refreshStore();
  return { error: null };
}

export async function renameUser(userId: string, fullName: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.rpc("rename_user", {
    p_user_id: userId,
    p_full_name: fullName,
  });
  if (error) return { error: readable(error, "Could not rename that user.") };
  revalidatePath("/dashboard/users");
  return { error: null };
}

export async function setUserRole(userId: string, role: "customer" | "admin"): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_staff_role", {
    p_user_id: userId,
    p_role: role,
  });
  if (error) return { error: readable(error, "Could not change that role.") };
  revalidatePath("/dashboard/users");
  return { error: null };
}

export async function deleteUser(userId: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const profile = await getSessionProfile();
  if (profile?.id === userId) return { error: "You cannot delete your own account." };
  const visible = await getBrandUsers();
  if (!visible.some((user) => user.id === userId)) return { error: "Not allowed." };
  if (!hasServiceRole()) return { error: "Add SUPABASE_SERVICE_ROLE_KEY to delete accounts." };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/users");
  return { error: null };
}

export async function createUser(formData: FormData): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  if (!hasServiceRole()) return { error: "Add SUPABASE_SERVICE_ROLE_KEY to create accounts." };

  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (fullName.length < 2 || !email.includes("@") || password.length < 8) {
    return { error: "Use a name, email, and a password of at least 8 characters." };
  }

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) return { error: error?.message ?? "Could not create the user." };

  const supabase = await createClient();
  const { error: attachError } = await supabase.rpc("attach_customer", {
    p_brand_slug: brandSlug,
    p_user_id: data.user.id,
  });
  if (attachError) return { error: readable(attachError, "The account was created but not linked to this store.") };

  revalidatePath("/dashboard/users");
  return { error: null };
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const brand = await getBrand();
  const supabase = await createClient();
  const { error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", orderId)
    .eq("brand_id", brand.id);
  if (error) return { error: "Could not update the order." };
  revalidatePath("/dashboard/orders");
  revalidatePath(`/orders/${orderId}`);
  return { error: null };
}

export async function updateBrandCopy(formData: FormData): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_brand_copy", {
    p_brand_slug: brandSlug,
    p_tagline: String(formData.get("tagline") ?? ""),
    p_transfer: String(formData.get("transferInstructions") ?? ""),
  });
  if (error) return { error: readable(error, "Could not save store notes.") };
  updateTag(catalogCacheTag());
  revalidatePath("/");
  revalidatePath("/checkout");
  revalidatePath("/dashboard");
  return { error: null };
}

export async function savePromoCode(formData: FormData): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;

  const id = String(formData.get("id") ?? "").trim();
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  const discountPercent = Number(formData.get("discountPercent"));
  const expiryMode = String(formData.get("expiryMode") ?? "days");
  const isActive = formData.get("isActive") === "on";

  if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
    return { error: "Use 2–40 letters, numbers, dashes, or underscores for the code." };
  }
  if (!Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 100) {
    return { error: "Discount must be a whole number between 1% and 100%." };
  }

  let expiresAt: string | null = null;
  if (expiryMode === "days") {
    const days = Number(formData.get("expiresInDays"));
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      return { error: "Enter a valid number of days (1–3650)." };
    }
    expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  } else if (expiryMode === "date") {
    const rawDate = String(formData.get("expiresOnDate") ?? "").trim();
    if (!rawDate) {
      return { error: "Choose an expiration date." };
    }
    // End of the selected date (local/UTC safe ISO)
    const parsed = new Date(`${rawDate}T23:59:59.999Z`);
    if (Number.isNaN(parsed.getTime())) {
      return { error: "Enter a valid expiration date." };
    }
    expiresAt = parsed.toISOString();
  } else if (expiryMode === "keep") {
    const existingIso = String(formData.get("existingExpiresAt") ?? "").trim();
    expiresAt = existingIso || null;
  }

  const brand = await getBrand();
  const supabase = await createClient();

  const payload = {
    brand_id: brand.id,
    code,
    discount_percent: discountPercent,
    expires_at: expiresAt,
    is_active: isActive,
    updated_at: new Date().toISOString(),
  };

  const { error } = id
    ? await supabase.from("promo_codes").update(payload).eq("id", id).eq("brand_id", brand.id)
    : await supabase.from("promo_codes").insert(payload);

  if (error) {
    if (error.message.includes("promo_codes_brand_code_unique")) {
      return { error: `Promo code "${code}" already exists.` };
    }
    return { error: readable(error, "Could not save promo code.") };
  }

  revalidatePath("/dashboard/promos");
  revalidatePath("/checkout");
  return { error: null };
}

export async function togglePromoCode(id: string, isActive: boolean): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const brand = await getBrand();
  const supabase = await createClient();
  const { error } = await supabase
    .from("promo_codes")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("brand_id", brand.id);
  if (error) return { error: "Could not update promo code." };
  revalidatePath("/dashboard/promos");
  revalidatePath("/checkout");
  return { error: null };
}

export async function deletePromoCode(id: string): Promise<Result> {
  const denied = await assertAdmin();
  if (denied) return denied;
  const brand = await getBrand();
  const supabase = await createClient();
  const { error } = await supabase
    .from("promo_codes")
    .delete()
    .eq("id", id)
    .eq("brand_id", brand.id);
  if (error) return { error: "Could not delete promo code." };
  revalidatePath("/dashboard/promos");
  revalidatePath("/checkout");
  return { error: null };
}
