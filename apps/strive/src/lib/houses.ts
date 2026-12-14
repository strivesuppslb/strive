import type { Product } from "@repo/commerce";

export const houses = [
  {
    slug: "applied-nutrition",
    name: "Applied Nutrition",
    line: "Critical Whey, ISO-XP, ABE, and creatine.",
    image:
      "https://cdn.shopify.com/s/files/1/0454/0871/4919/files/ISO-XP_1.8_-_Strawberry.jpg?v=1790908150",
  },
  {
    slug: "rule-one",
    name: "Rule One",
    line: "R1 isolate, PreLift, and the daily basics.",
    image:
      "https://cdn.shopify.com/s/files/1/0052/6657/1334/files/r1pwi_1.5lb_chocolate-fudge-front_2636b191-776e-4255-921c-47dba8b3cc65.png?v=1787252453",
  },
  {
    slug: "muscletech",
    name: "MuscleTech",
    line: "Nitro-Tech, Cell-Tech, and EuphoriQ.",
    image:
      "https://cdn.shopify.com/s/files/1/1214/7132/files/MuscleTech-NitroTech-2lb-chocolate.jpg?v=1764974667",
  },
] as const;

export type HouseSlug = (typeof houses)[number]["slug"];

export function productHouse(name: string): HouseSlug | null {
  const value = name.toLowerCase();
  if (value.startsWith("applied nutrition")) return "applied-nutrition";
  if (value.startsWith("rule one")) return "rule-one";
  if (value.startsWith("muscletech")) return "muscletech";
  return null;
}

export function productsInHouse(products: Product[], slug: HouseSlug) {
  return products.filter((product) => productHouse(product.name) === slug);
}
