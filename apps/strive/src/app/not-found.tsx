import { BrandLockup } from "@/components/mark";
import { NotFoundCard } from "@/components/not-found-card";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 · Page Not Found",
  description: "The page or supplement you are looking for is not available at Strive Lebanon.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <div className="nf-shell">
      <header className="nf-header">
        <Link href="/" className="wordmark" aria-label="Strive home">
          <BrandLockup tone="light" />
        </Link>
        <nav className="nf-nav" aria-label="Quick navigation">
          <Link href="/shop">Shop</Link>
          <Link href="/cart">Cart</Link>
          <Link href="/account">Account</Link>
        </nav>
      </header>

      <main className="nf-main">
        <NotFoundCard />
      </main>
    </div>
  );
}
