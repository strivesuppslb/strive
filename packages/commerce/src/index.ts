export type PaymentMethod = "cash" | "transfer";
export type OrderStatus = "pending" | "confirmed" | "fulfilled" | "cancelled";
export type UserRole = "customer" | "admin";

export type Brand = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  currency: string;
  transferInstructions: string;
};

export type ProductOptionChoice = {
  name: string;
  priceCents: number | null;
};

export type ProductOptionGroup = {
  group: string;
  values: ProductOptionChoice[];
};

export type ProductOptionPrice = {
  valueId: string;
  priceCents: number | null;
};

export function optionPriceCents(
  baseCents: number,
  groups: ProductOptionGroup[],
  selected: SelectedOption[],
) {
  const priced = selected.flatMap((choice) => {
    const match = groups
      .find((group) => group.group === choice.group)
      ?.values.find((value) => value.name === choice.value);
    return match?.priceCents != null ? [match.priceCents] : [];
  });
  if (priced.length === 0) return baseCents;
  return priced.reduce((sum, price) => sum + price, 0);
}

export type SelectedOption = {
  group: string;
  value: string;
};

export type CatalogTerm = {
  id: string;
  name: string;
  slug: string;
  featured: boolean;
  imageUrl: string | null;
};

export type CatalogGroup = {
  id: string;
  name: string;
  slug: string;
  terms: CatalogTerm[];
};

export type ProductTerm = {
  id: string;
  group: string;
  groupSlug: string;
  name: string;
  slug: string;
};

export type StoreOptionGroup = {
  id: string;
  name: string;
  values: { id: string; name: string }[];
};

export type Product = {
  id: string;
  brandId: string;
  name: string;
  slug: string;
  description: string;
  priceCents: number;
  category: string;
  featured?: boolean;
  terms?: ProductTerm[];
  selectedTermIds?: string[];
  options?: ProductOptionGroup[];
  selectedOptionIds?: string[];
  optionPrices?: ProductOptionPrice[];
  imageUrl: string | null;
  stock: number;
  isActive: boolean;
};

export type CartLine = {
  productId: string;
  slug: string;
  name: string;
  priceCents: number;
  category: string;
  quantity: number;
  options?: SelectedOption[];
};

export function cartLineKey(productId: string, options: SelectedOption[] = []) {
  const detail = [...options]
    .sort((a, b) => a.group.localeCompare(b.group))
    .map((option) => `${option.group}=${option.value}`)
    .join("&");
  return `${productId}?${detail}`;
}

export function optionLabel(options: SelectedOption[] = []) {
  return [...options]
    .sort((a, b) => a.group.localeCompare(b.group))
    .map((option) => `${option.group}: ${option.value}`)
    .join(", ");
}

export type Profile = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  emailVerifiedAt: string | null;
  role: UserRole;
  brandId: string | null;
};

export type SavedAddress = {
  id: string;
  label: string;
  phone: string;
  city: string;
  address: string;
  notes: string | null;
  isDefault: boolean;
};

export type PromoCode = {
  id: string;
  code: string;
  discountPercent: number;
  expiresAt: string | null;
  isActive: boolean;
  usageCount: number;
  createdAt: string;
};

export function applyPromoDiscount(subtotalCents: number, discountPercent: number) {
  const safeSubtotal = Math.max(0, Math.round(subtotalCents));
  const safePercent = Math.min(100, Math.max(0, Math.round(discountPercent)));
  const discountCents = Math.min(
    safeSubtotal,
    Math.round((safeSubtotal * safePercent) / 100),
  );
  return {
    subtotalCents: safeSubtotal,
    discountCents,
    totalCents: Math.max(0, safeSubtotal - discountCents),
  };
}

export type OrderItem = {
  id: string;
  productName: string;
  quantity: number;
  unitPriceCents: number;
};

export type StoreOrder = {
  id: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  customerName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  notes: string | null;
  subtotalCents?: number;
  discountCents?: number;
  promoCode?: string | null;
  promoDiscountPercent?: number | null;
  totalCents: number;
  createdAt: string;
  isGuest?: boolean;
  items: OrderItem[];
};

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "fulfilled",
  "cancelled",
];

export function formatMoney(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function paymentLabel(method: PaymentMethod) {
  return method === "cash" ? "Cash on delivery" : "Wish transfer";
}

export function statusLabel(status: OrderStatus) {
  return status.slice(0, 1).toUpperCase() + status.slice(1);
}

const ORDER_TIME_ZONE = "Asia/Beirut";

export function formatOrderDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: ORDER_TIME_ZONE,
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function formatOrderTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: ORDER_TIME_ZONE,
    }).format(date);
  } catch {
    return "";
  }
}

export function formatOrderDateTime(iso: string) {
  const day = formatOrderDate(iso);
  const time = formatOrderTime(iso);
  return time ? `${day} · ${time}` : day;
}
