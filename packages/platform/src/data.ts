import type {
  Brand,
  CatalogGroup,
  Product,
  ProductOptionGroup,
  ProductTerm,
  Profile,
  PromoCode,
  SavedAddress,
  StoreOptionGroup,
  StoreOrder,
} from "@repo/commerce";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { brandSlug, isSupabaseConfigured } from "./config";
import { getPreviewCatalog, resolveProductImage } from "./preview";
import { createPublicClient } from "./supabase/public";
import { createClient } from "./supabase/server";

export function catalogCacheTag(slug = brandSlug) {
  return `catalog:${slug}`;
}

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
  subtotal_cents?: number | null;
  discount_cents?: number | null;
  promo_code?: string | null;
  promo_discount_percent?: number | null;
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

type ProductTermAssignment = {
  product_id: string;
  term_id: string;
};

type ProductOptionAssignment = {
  product_id: string;
  value_id: string;
  price_cents: number | null;
};

type PublicCatalogSnapshot = {
  brand: Brand;
  groups: CatalogGroup[];
  optionGroups: StoreOptionGroup[];
  products: Product[];
};

function mapProduct(row: ProductRow, resolveImage = true): Product {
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
    imageUrl: resolveImage ? resolveProductImage(row.slug, row.image_url) : row.image_url,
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
    subtotalCents: row.subtotal_cents ?? row.total_cents,
    discountCents: row.discount_cents ?? 0,
    promoCode: row.promo_code ?? null,
    promoDiscountPercent: row.promo_discount_percent ?? null,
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

function assembleProducts(
  products: Product[],
  groups: CatalogGroup[],
  optionGroups: StoreOptionGroup[],
  termAssignments: ProductTermAssignment[],
  optionAssignments: ProductOptionAssignment[],
): Product[] {
  const valueName = new Map(
    optionGroups.flatMap((group) =>
      group.values.map((value) => [value.id, { group: group.name, value: value.name }]),
    ),
  );
  const termName = new Map(
    groups.flatMap((group) =>
      group.terms.map((term) => [
        term.id,
        {
          id: term.id,
          group: group.name,
          groupSlug: group.slug,
          name: term.name,
          slug: term.slug,
        } satisfies ProductTerm,
      ]),
    ),
  );

  const termsByProduct = new Map<string, ProductTerm[]>();
  for (const item of termAssignments) {
    const term = termName.get(item.term_id);
    if (!term) continue;
    const list = termsByProduct.get(item.product_id);
    if (list) list.push(term);
    else termsByProduct.set(item.product_id, [term]);
  }

  const optionsByProduct = new Map<string, ProductOptionAssignment[]>();
  for (const item of optionAssignments) {
    const list = optionsByProduct.get(item.product_id);
    if (list) list.push(item);
    else optionsByProduct.set(item.product_id, [item]);
  }

  return products.map((product) => {
    const selected = optionsByProduct.get(product.id) ?? [];
    const grouped = new Map<string, { name: string; priceCents: number | null }[]>();
    for (const item of selected) {
      const match = valueName.get(item.value_id);
      if (!match) continue;
      const list = grouped.get(match.group);
      const entry = { name: match.value, priceCents: item.price_cents ?? null };
      if (list) list.push(entry);
      else grouped.set(match.group, [entry]);
    }
    const options: ProductOptionGroup[] = [...grouped.entries()].map(([group, values]) => ({
      group,
      values: values.sort((a, b) => a.name.localeCompare(b.name)),
    }));
    const terms = termsByProduct.get(product.id) ?? [];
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

type QueryClient = ReturnType<typeof createPublicClient>;

async function fetchCatalogRelations(
  supabase: QueryClient,
  brandId: string,
  productRows: ProductRow[],
  resolveImages: boolean,
): Promise<{
  groups: CatalogGroup[];
  optionGroups: StoreOptionGroup[];
  products: Product[];
}> {
  const [catalogGroupsRes, optionGroupsRes] = await Promise.all([
    supabase.from("catalog_groups").select("id, name, slug").eq("brand_id", brandId).order("name"),
    supabase.from("option_groups").select("id, name").eq("brand_id", brandId).order("name"),
  ]);

  const rawGroups = catalogGroupsRes.error || !catalogGroupsRes.data ? [] : catalogGroupsRes.data;
  const rawOptionGroups = optionGroupsRes.error || !optionGroupsRes.data ? [] : optionGroupsRes.data;

  const groupIds = rawGroups.map((group) => group.id);
  const optionGroupIds = rawOptionGroups.map((group) => group.id);
  const productIds = productRows.map((product) => product.id);

  const [termsRes, optionValuesRes, productTermsRes, productOptionsRes] = await Promise.all([
    groupIds.length > 0
      ? supabase
          .from("catalog_terms")
          .select("id, group_id, name, slug, featured, image_url")
          .in("group_id", groupIds)
          .order("name")
      : Promise.resolve({ data: [], error: null }),
    optionGroupIds.length > 0
      ? supabase
          .from("option_values")
          .select("id, group_id, name")
          .in("group_id", optionGroupIds)
          .order("name")
      : Promise.resolve({ data: [], error: null }),
    productIds.length > 0
      ? supabase.from("product_terms").select("product_id, term_id").in("product_id", productIds)
      : Promise.resolve({ data: [], error: null }),
    productIds.length > 0
      ? supabase
          .from("product_option_values")
          .select("product_id, value_id, price_cents")
          .in("product_id", productIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const [termsData, chosenOptions] = await Promise.all([
    termsRes.error
      ? supabase
          .from("catalog_terms")
          .select("id, group_id, name, slug, featured")
          .in("group_id", groupIds)
          .order("name")
          .then((res) => (res.data ?? []).map((term) => ({ ...term, image_url: null as string | null })))
      : Promise.resolve(termsRes.data ?? []),
    productOptionsRes.error
      ? supabase
          .from("product_option_values")
          .select("product_id, value_id")
          .in("product_id", productIds)
          .then((res) => (res.data ?? []).map((item) => ({ ...item, price_cents: null as number | null })))
      : Promise.resolve(productOptionsRes.data ?? []),
  ]);

  const termsByGroup = new Map<string, CatalogGroup["terms"]>();
  for (const term of termsData) {
    const mapped = {
      id: term.id,
      name: term.name,
      slug: term.slug,
      featured: Boolean(term.featured),
      imageUrl: term.image_url ?? null,
    };
    const list = termsByGroup.get(term.group_id);
    if (list) list.push(mapped);
    else termsByGroup.set(term.group_id, [mapped]);
  }

  const groups: CatalogGroup[] = rawGroups.map((group) => ({
    id: group.id,
    name: group.name,
    slug: group.slug,
    terms: termsByGroup.get(group.id) ?? [],
  }));

  const valuesByGroup = new Map<string, StoreOptionGroup["values"]>();
  for (const value of optionValuesRes.data ?? []) {
    const mapped = { id: value.id, name: value.name };
    const list = valuesByGroup.get(value.group_id);
    if (list) list.push(mapped);
    else valuesByGroup.set(value.group_id, [mapped]);
  }

  const optionGroups: StoreOptionGroup[] = rawOptionGroups.map((group) => ({
    id: group.id,
    name: group.name,
    values: valuesByGroup.get(group.id) ?? [],
  }));

  const products = assembleProducts(
    productRows.map((row) => mapProduct(row, resolveImages)),
    groups,
    optionGroups,
    (productTermsRes.data ?? []) as ProductTermAssignment[],
    chosenOptions as ProductOptionAssignment[],
  );

  return { groups, optionGroups, products };
}

async function loadPublicCatalogRaw(slug: string): Promise<PublicCatalogSnapshot> {
  const supabase = createPublicClient();
  const { data: brandRow, error: brandError } = await supabase
    .from("brands")
    .select("id, slug, name, tagline, currency, transfer_instructions")
    .eq("slug", slug)
    .single();

  if (brandError || !brandRow) {
    throw new Error(`Store "${slug}" was not found. Apply the Supabase migration first.`);
  }

  const brand: Brand = {
    id: brandRow.id,
    slug: brandRow.slug,
    name: brandRow.name,
    tagline: brandRow.tagline,
    currency: brandRow.currency,
    transferInstructions: brandRow.transfer_instructions,
  };

  const [productsRes, catalogGroupsRes, optionGroupsRes] = await Promise.all([
    supabase
      .from("products")
      .select("*")
      .eq("brand_id", brand.id)
      .eq("is_active", true)
      .order("name"),
    supabase.from("catalog_groups").select("id, name, slug").eq("brand_id", brand.id).order("name"),
    supabase.from("option_groups").select("id, name").eq("brand_id", brand.id).order("name"),
  ]);

  if (productsRes.error) throw new Error(productsRes.error.message);

  const productRows = (productsRes.data ?? []) as ProductRow[];
  const rawGroups = catalogGroupsRes.error || !catalogGroupsRes.data ? [] : catalogGroupsRes.data;
  const rawOptionGroups = optionGroupsRes.error || !optionGroupsRes.data ? [] : optionGroupsRes.data;

  const groupIds = rawGroups.map((group) => group.id);
  const optionGroupIds = rawOptionGroups.map((group) => group.id);
  const productIds = productRows.map((product) => product.id);

  const [termsRes, optionValuesRes, productTermsRes, productOptionsRes] = await Promise.all([
    groupIds.length > 0
      ? supabase
          .from("catalog_terms")
          .select("id, group_id, name, slug, featured, image_url")
          .in("group_id", groupIds)
          .order("name")
      : Promise.resolve({ data: [], error: null }),
    optionGroupIds.length > 0
      ? supabase
          .from("option_values")
          .select("id, group_id, name")
          .in("group_id", optionGroupIds)
          .order("name")
      : Promise.resolve({ data: [], error: null }),
    productIds.length > 0
      ? supabase.from("product_terms").select("product_id, term_id").in("product_id", productIds)
      : Promise.resolve({ data: [], error: null }),
    productIds.length > 0
      ? supabase
          .from("product_option_values")
          .select("product_id, value_id, price_cents")
          .in("product_id", productIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const [termsData, chosenOptions] = await Promise.all([
    termsRes.error
      ? supabase
          .from("catalog_terms")
          .select("id, group_id, name, slug, featured")
          .in("group_id", groupIds)
          .order("name")
          .then((res) => (res.data ?? []).map((term) => ({ ...term, image_url: null as string | null })))
      : Promise.resolve(termsRes.data ?? []),
    productOptionsRes.error
      ? supabase
          .from("product_option_values")
          .select("product_id, value_id")
          .in("product_id", productIds)
          .then((res) => (res.data ?? []).map((item) => ({ ...item, price_cents: null as number | null })))
      : Promise.resolve(productOptionsRes.data ?? []),
  ]);

  const termsByGroup = new Map<string, CatalogGroup["terms"]>();
  for (const term of termsData) {
    const mapped = {
      id: term.id,
      name: term.name,
      slug: term.slug,
      featured: Boolean(term.featured),
      imageUrl: term.image_url ?? null,
    };
    const list = termsByGroup.get(term.group_id);
    if (list) list.push(mapped);
    else termsByGroup.set(term.group_id, [mapped]);
  }

  const groups: CatalogGroup[] = rawGroups.map((group) => ({
    id: group.id,
    name: group.name,
    slug: group.slug,
    terms: termsByGroup.get(group.id) ?? [],
  }));

  const valuesByGroup = new Map<string, StoreOptionGroup["values"]>();
  for (const value of optionValuesRes.data ?? []) {
    const mapped = { id: value.id, name: value.name };
    const list = valuesByGroup.get(value.group_id);
    if (list) list.push(mapped);
    else valuesByGroup.set(value.group_id, [mapped]);
  }

  const optionGroups: StoreOptionGroup[] = rawOptionGroups.map((group) => ({
    id: group.id,
    name: group.name,
    values: valuesByGroup.get(group.id) ?? [],
  }));

  const products = assembleProducts(
    productRows.map((row) => mapProduct(row, false)),
    groups,
    optionGroups,
    (productTermsRes.data ?? []) as ProductTermAssignment[],
    chosenOptions as ProductOptionAssignment[],
  );

  return { brand, groups, optionGroups, products };
}

const getCachedPublicCatalog = unstable_cache(
  async (slug: string) => loadPublicCatalogRaw(slug),
  ["storefront-catalog-v1"],
  {
    revalidate: 300,
    tags: [catalogCacheTag()],
  },
);

const getPublicCatalogSnapshot = cache(async (): Promise<PublicCatalogSnapshot> => {
  const snapshot = await getCachedPublicCatalog(brandSlug);
  return {
    ...snapshot,
    products: snapshot.products.map((product) => ({
      ...product,
      imageUrl: resolveProductImage(product.slug, product.imageUrl),
    })),
  };
});

export const getBrand = cache(async (): Promise<Brand> => {
  if (!isSupabaseConfigured()) {
    const preview = getPreviewCatalog();
    if (!preview) {
      throw new Error("Connect Supabase, or register a preview catalog for this store.");
    }
    return preview.brand;
  }
  const snapshot = await getPublicCatalogSnapshot();
  return snapshot.brand;
});

export const getCatalogGroups = cache(async (): Promise<CatalogGroup[]> => {
  if (!isSupabaseConfigured()) return getPreviewCatalog()?.groups ?? [];
  const snapshot = await getPublicCatalogSnapshot();
  return snapshot.groups;
});

export const getOptionGroups = cache(async (): Promise<StoreOptionGroup[]> => {
  if (!isSupabaseConfigured()) return [];
  const snapshot = await getPublicCatalogSnapshot();
  return snapshot.optionGroups;
});

export async function getProducts(options?: { includeHidden?: boolean }): Promise<Product[]> {
  if (!isSupabaseConfigured()) return getPreviewCatalog()?.products ?? [];
  if (!options?.includeHidden) {
    const snapshot = await getPublicCatalogSnapshot();
    return snapshot.products;
  }

  const [brand, supabase] = await Promise.all([getBrand(), createClient()]);
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("brand_id", brand.id)
    .order("name");
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as ProductRow[];
  const { products } = await fetchCatalogRelations(supabase, brand.id, rows, true);
  return products;
}

export const getProduct = cache(async (slug: string): Promise<Product | null> => {
  const products = await getProducts();
  return products.find((product) => product.slug === slug) ?? null;
});

export async function getProductById(id: string): Promise<Product | null> {
  if (!isSupabaseConfigured()) {
    return getPreviewCatalog()?.products.find((product) => product.id === id) ?? null;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as ProductRow;
  const { products } = await fetchCatalogRelations(supabase, row.brand_id, [row], true);
  return products[0] ?? null;
}

export const getSessionProfile = cache(async (): Promise<Profile | null> => {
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
});

const orderSelect = `
  id, user_id, status, payment_method, customer_name, customer_email, phone, city, address, notes,
  subtotal_cents, discount_cents, promo_code, promo_discount_percent, total_cents, created_at,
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

type AddressRow = {
  id: string;
  label: string;
  phone: string;
  city: string;
  address: string;
  notes: string | null;
  is_default: boolean;
};

export async function getMyAddresses(): Promise<SavedAddress[]> {
  const profile = await getSessionProfile();
  if (!profile) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customer_addresses")
    .select("id, label, phone, city, address, notes, is_default")
    .eq("user_id", profile.id)
    .order("is_default", { ascending: false })
    .order("updated_at", { ascending: false });
  if (error || !data) return [];
  return (data as AddressRow[]).map((row) => ({
    id: row.id,
    label: row.label ?? "",
    phone: row.phone,
    city: row.city,
    address: row.address,
    notes: row.notes,
    isDefault: Boolean(row.is_default),
  }));
}

export async function getBrandOrders() {
  if (!isSupabaseConfigured()) return [];
  const [brand, supabase] = await Promise.all([getBrand(), createClient()]);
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

type PromoCodeRow = {
  id: string;
  code: string;
  discount_percent: number;
  expires_at: string | null;
  is_active: boolean;
  usage_count: number;
  created_at: string;
};

export async function getBrandPromoCodes(): Promise<PromoCode[]> {
  if (!isSupabaseConfigured()) return [];
  const [brand, supabase] = await Promise.all([getBrand(), createClient()]);
  const { data, error } = await supabase
    .from("promo_codes")
    .select("id, code, discount_percent, expires_at, is_active, usage_count, created_at")
    .eq("brand_id", brand.id)
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return (data as PromoCodeRow[]).map((row) => ({
    id: row.id,
    code: row.code,
    discountPercent: row.discount_percent,
    expiresAt: row.expires_at,
    isActive: Boolean(row.is_active),
    usageCount: row.usage_count ?? 0,
    createdAt: row.created_at,
  }));
}
