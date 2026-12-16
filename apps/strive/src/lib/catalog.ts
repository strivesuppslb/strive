import type { Brand, Product } from "@repo/commerce";

const img = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;

export const catalogImages: Record<string, string> = {
  "whey-isolate": img("photo-1775200279682-cf9af4cb2e4e"),
  "whey-concentrate": img("photo-1693996046506-b6571eaa8259"),
  "pre-workout": img("photo-1704650311981-419f841421cc"),
  "creatine-monohydrate": img("photo-1704650312191-005ab02786f5"),
  "essential-aminos": img("photo-1593095948071-474c5cc2989d"),
  "daily-multivitamin":
    "https://images.pexels.com/photos/3683074/pexels-photo-3683074.jpeg?auto=compress&cs=tinysrgb&w=1400",
  "mass-gainer": img("photo-1774935989990-5b46f7ad7f3e"),
  "omega-3": img("photo-1670850756988-a1943aa0e554"),
};

export const lifestyleImages = {
  hero: img("photo-1534438327276-14e5300c3a48"),
  lift: img("photo-1541534741688-6078c6bfb5c5"),
  barbell: img("photo-1517963879433-6ad2b056d712"),
  floor: img("photo-1583454110551-21f2fa2afe61"),
  salmon: img("photo-1607623814075-e51df1bdc82f"),
  session: img("photo-1571019614242-c5c5dee9f50b"),
};

export function resolveProductImage(slug: string, imageUrl: string | null) {
  return imageUrl || catalogImages[slug] || null;
}

const rows: Array<[string, string, string, number, string, number]> = [
  [
    "Whey Isolate",
    "whey-isolate",
    "Ultra-filtered, fast-digesting whey protein isolate for lean post-workout recovery. Low carb, high protein, 900g.",
    6499,
    "Protein",
    40,
  ],
  [
    "Whey Concentrate",
    "whey-concentrate",
    "High-protein everyday whey concentrate for hitting your daily macro targets and supporting lean muscle growth. 2.2kg.",
    7999,
    "Protein",
    30,
  ],
  [
    "Pre-Workout",
    "pre-workout",
    "High-energy pre-workout formula built for focus, pump, and training endurance during hard gym sessions. 30 servings.",
    4499,
    "Pre-Workout",
    36,
  ],
  [
    "Creatine Monohydrate",
    "creatine-monohydrate",
    "Pure micronized creatine monohydrate to support strength, explosive power output, and cellular recovery. 300g, unflavored.",
    2999,
    "Creatine",
    50,
  ],
  [
    "Essential Aminos",
    "essential-aminos",
    "Complete essential amino acid (EAA) powder for intra-workout hydration, muscle preservation, and recovery. 30 servings.",
    3999,
    "Aminos",
    28,
  ],
  [
    "Daily Multivitamin",
    "daily-multivitamin",
    "Comprehensive daily micronutrient base formulated for active athletes during heavy training weeks. 60 capsules.",
    2499,
    "Wellness",
    45,
  ],
  [
    "Mass Gainer",
    "mass-gainer",
    "Calorie-dense protein and complex carbohydrate gainer built to support clean bulking and weight gain. 3kg.",
    6999,
    "Protein",
    18,
  ],
  [
    "Omega-3",
    "omega-3",
    "Purified EPA & DHA fish oil softgels supporting joint mobility, heart health, and daily recovery. 90 softgels.",
    2199,
    "Wellness",
    40,
  ],
];

export const demoBrand: Brand = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "strive",
  name: "Strive",
  tagline: "Fuel the next rep.",
  currency: "USD",
  transferInstructions:
    "Send the order total by Wish transfer to +961 81 247 794, then send your order number and receipt on WhatsApp to +961 81 247 794. We pack the order once the transfer is confirmed. Cash is collected on delivery — this store does not take card payments.",
};

export const demoProducts: Product[] = rows.map(
  ([name, slug, description, priceCents, category, stock], index) => ({
    id: `00000000-0000-4000-8000-${String(index + 2).padStart(12, "0")}`,
    brandId: demoBrand.id,
    name,
    slug,
    description,
    priceCents,
    category,
    imageUrl: catalogImages[slug] ?? null,
    stock,
    isActive: true,
  }),
);
