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
