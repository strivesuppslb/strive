import type {
  Brand,
  CatalogGroup,
  Product,
  ProductOptionGroup,
  ProductTerm,
  Profile,
  StoreOptionGroup,
  StoreOrder,
} from "@repo/commerce";
import { brandSlug, isSupabaseConfigured } from "./config";
import { getPreviewCatalog, resolveProductImage } from "./preview";
import { createClient } from "./supabase/server";

type ProductRow = {
  id: string;
  brand_id: string;
  name: string;
  slug: string;
  description: string;
  price_cents: number;
  category: string;
  featured?: boolean;
  image_url: string | null;
  stock: number;
  is_active: boolean;
};

type ProfileRow = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  email_verified_at: string | null;
  role: "customer" | "admin";
  brand_id: string | null;
};

type OrderRow = {
  id: string;
  user_id?: string | null;
  status: StoreOrder["status"];
  payment_method: StoreOrder["paymentMethod"];
  customer_name: string;
  customer_email?: string | null;
  phone: string;
  city: string;
  address: string;
  notes: string | null;
  total_cents: number;
  created_at: string;
  profiles: { email: string } | { email: string }[] | null;
  order_items: {
    id: string;
    product_name: string;
    quantity: number;
    unit_price_cents: number;
  }[];
};

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    brandId: row.brand_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    priceCents: row.price_cents,
    category: row.category,
    featured: Boolean(row.featured),
    terms: [],
    selectedTermIds: [],
    options: [],
    selectedOptionIds: [],
    imageUrl: resolveProductImage(row.slug, row.image_url),
    stock: row.stock,
    isActive: row.is_active,
  };
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    emailVerifiedAt: row.email_verified_at,
    role: row.role,
    brandId: row.brand_id,
  };
}

function one<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function mapOrder(row: OrderRow): StoreOrder {
  const profile = one(row.profiles);
  return {
    id: row.id,
    status: row.status,
    paymentMethod: row.payment_method,
    customerName: row.customer_name,
    email: row.customer_email ?? profile?.email ?? "",
    phone: row.phone,
    city: row.city,
    address: row.address,
    notes: row.notes,
    totalCents: row.total_cents,
    createdAt: row.created_at,
    isGuest: row.user_id === null,
    items: (row.order_items ?? []).map((item) => ({
      id: item.id,
      productName: item.product_name,
      quantity: item.quantity,
      unitPriceCents: item.unit_price_cents,
    })),
  };
}

export async function getBrand(): Promise<Brand> {
  if (!isSupabaseConfigured()) {
    const preview = getPreviewCatalog();
    if (!preview) {
      throw new Error("Connect Supabase, or register a preview catalog for this store.");
    }
    return preview.brand;
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("brands")
    .select("id, slug, name, tagline, currency, transfer_instructions")
    .eq("slug", brandSlug)
    .single();

  if (error || !data) {
    throw new Error(`Store "${brandSlug}" was not found. Apply the Supabase migration first.`);
  }

  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    tagline: data.tagline,
    currency: data.currency,
    transferInstructions: data.transfer_instructions,
  };
}

export async function getCatalogGroups(): Promise<CatalogGroup[]> {
  if (!isSupabaseConfigured()) return getPreviewCatalog()?.groups ?? [];
  const brand = await getBrand();
  const supabase = await createClient();
  const { data: groups, error } = await supabase
    .from("catalog_groups")
    .select("id, name, slug")
    .eq("brand_id", brand.id)
    .order("name");
  if (error || !groups) return [];
  const ids = groups.map((group) => group.id);
  const termsQuery = ids.length
    ? await supabase.from("catalog_terms").select("id, group_id, name, slug, featured, image_url").in("group_id", ids).order("name")
    : { data: [], error: null };
  const terms = termsQuery.error
    ? (
        await supabase.from("catalog_terms").select("id, group_id, name, slug, featured").in("group_id", ids).order("name")
      ).data?.map((term) => ({ ...term, image_url: null as string | null }))
    : termsQuery.data;
  return groups.map((group) => ({
    id: group.id,
    name: group.name,
    slug: group.slug,
    terms: (terms ?? [])
      .filter((term) => term.group_id === group.id)
      .map((term) => ({
        id: term.id,
        name: term.name,
        slug: term.slug,
        featured: Boolean(term.featured),
        imageUrl: term.image_url ?? null,
      })),
  }));
}

export async function getOptionGroups(): Promise<StoreOptionGroup[]> {
  if (!isSupabaseConfigured()) return [];
  const brand = await getBrand();
  const supabase = await createClient();
  const { data: groups, error } = await supabase
    .from("option_groups")
    .select("id, name")
    .eq("brand_id", brand.id)
    .order("name");
  if (error || !groups) return [];
  const ids = groups.map((group) => group.id);
  const { data: values } = ids.length
    ? await supabase.from("option_values").select("id, group_id, name").in("group_id", ids).order("name")
    : { data: [] };
  return groups.map((group) => ({
    id: group.id,
    name: group.name,
    values: (values ?? [])
      .filter((value) => value.group_id === group.id)
      .map((value) => ({ id: value.id, name: value.name })),
  }));
}

async function withCatalog(products: Product[]) {
  const groups = await getCatalogGroups();
  const optionGroups = await getOptionGroups();
  const valueName = new Map(
    optionGroups.flatMap((group) => group.values.map((value) => [value.id, { group: group.name, value: value.name }])),
  );
  const termName = new Map(
    groups.flatMap((group) =>
      group.terms.map((term) => [
        term.id,
        { id: term.id, group: group.name, groupSlug: group.slug, name: term.name, slug: term.slug } satisfies ProductTerm,
      ]),
    ),
  );
  const supabase = await createClient();
  const ids = products.map((product) => product.id);
  const assignedQuery = ids.length
    ? await supabase.from("product_terms").select("product_id, term_id").in("product_id", ids)
    : { data: [] };
  const priced = ids.length
    ? await supabase.from("product_option_values").select("product_id, value_id, price_cents").in("product_id", ids)
    : { data: [], error: null };
  const chosen = priced.error
    ? (
        await supabase.from("product_option_values").select("product_id, value_id").in("product_id", ids)
      ).data?.map((item) => ({ ...item, price_cents: null as number | null }))
    : priced.data;

  return products.map((product) => {
    const selected = (chosen ?? []).filter((item) => item.product_id === product.id);
    const grouped = new Map<string, { name: string; priceCents: number | null }[]>();
    for (const item of selected) {
      const match = valueName.get(item.value_id);
      if (!match) continue;
      grouped.set(match.group, [
        ...(grouped.get(match.group) ?? []),
        { name: match.value, priceCents: item.price_cents ?? null },
      ]);
    }
    const options: ProductOptionGroup[] = [...grouped.entries()].map(([group, values]) => ({
      group,
      values: values.sort((a, b) => a.name.localeCompare(b.name)),
    }));
    const terms = (assignedQuery.data ?? [])
      .filter((item) => item.product_id === product.id)
      .map((item) => termName.get(item.term_id))
      .filter((term): term is ProductTerm => Boolean(term));
    return {
      ...product,
      category: terms[0]?.name ?? product.category,
      terms,
      selectedTermIds: terms.map((term) => term.id),
      options,
      selectedOptionIds: selected.map((item) => item.value_id),
      optionPrices: selected.map((item) => ({
        valueId: item.value_id,
        priceCents: item.price_cents ?? null,
      })),
    };
  });
}

export async function getProducts(options?: { includeHidden?: boolean }) {
  if (!isSupabaseConfigured()) return getPreviewCatalog()?.products ?? [];
  const brand = await getBrand();
  const supabase = await createClient();
  let query = supabase.from("products").select("*").eq("brand_id", brand.id).order("name");
  if (!options?.includeHidden) query = query.eq("is_active", true);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as ProductRow[];
  return withCatalog(rows.map(mapProduct));
}

export async function getProduct(slug: string) {
  const products = await getProducts();
  return products.find((product) => product.slug === slug) ?? null;
}

export async function getProductById(id: string) {
  if (!isSupabaseConfigured()) {
    return getPreviewCatalog()?.products.find((product) => product.id === id) ?? null;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as ProductRow;
  const [product] = await withCatalog([mapProduct(row)]);
  return product;
}

export async function getSessionProfile(): Promise<Profile | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, email_verified_at, role, brand_id")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    const { data: legacy } = await supabase
      .from("profiles")
      .select("id, full_name, email, role, brand_id")
      .eq("id", userId)
      .maybeSingle();
    return legacy
      ? mapProfile({ ...(legacy as ProfileRow), phone: null, email_verified_at: null })
      : null;
  }

  return profile ? mapProfile(profile as ProfileRow) : null;
}

const orderSelect = `
  id, user_id, status, payment_method, customer_name, customer_email, phone, city, address, notes, total_cents, created_at,
  profiles (email),
  order_items (id, product_name, quantity, unit_price_cents)
`;

export async function getOrder(id: string) {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("orders").select(orderSelect).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapOrder(data as OrderRow) : null;
}

export async function getGuestOrder(id: string, guestToken: string): Promise<StoreOrder | null> {
  if (!isSupabaseConfigured() || !guestToken) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_guest_order", {
    p_order_id: id,
    p_guest_token: guestToken,
  });
  if (error || !data) return null;
  return data as StoreOrder;
}

export async function getMyOrders() {
  const profile = await getSessionProfile();
  if (!profile) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(orderSelect)
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as OrderRow[]).map(mapOrder);
}

export async function getBrandOrders() {
  if (!isSupabaseConfigured()) return [];
  const brand = await getBrand();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(orderSelect)
    .eq("brand_id", brand.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as OrderRow[]).map(mapOrder);
}

export async function getBrandUsers() {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, email_verified_at, role, brand_id")
    .order("created_at", { ascending: false });
  if (error) {
    const legacy = await supabase
      .from("profiles")
      .select("id, full_name, email, role, brand_id")
      .order("created_at", { ascending: false });
    if (legacy.error) throw new Error(legacy.error.message);
    return (legacy.data as ProfileRow[]).map((row) =>
      mapProfile({ ...row, phone: null, email_verified_at: null }),
    );
  }
  return (data as ProfileRow[]).map(mapProfile);
}
