import { NotFoundCard } from "@/components/not-found-card";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "404 · Page Not Found",
  description: "The page or supplement you are looking for is not available at Strive Lebanon.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function StoreNotFound() {
  return (
    <div className="nf-main">
      <NotFoundCard />
    </div>
  );
}
