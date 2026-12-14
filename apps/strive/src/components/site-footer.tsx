import Link from "next/link";

export function SiteFooter({
  groups,
}: {
  groups: { slug: string; name: string; terms: { slug: string; name: string }[] }[];
}) {
  return (
    <footer className="site-footer">
      <div className="footer-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/strive-logo.jpg" alt="Strive" />
        <p>Supplements for people who train. Pay cash on delivery or by transfer. Nothing is charged on this site.</p>
      </div>
      <div>
        <span>Shop</span>
        <Link href="/shop">All products</Link>
        {groups.flatMap((group) =>
          group.terms.map((term) => (
            <Link key={`${group.slug}-${term.slug}`} href={`/shop?${group.slug}=${term.slug}`}>
              {term.name}
            </Link>
          )),
        )}
      </div>
      <div>
        <span>Account</span>
        <Link href="/account">Profile</Link>
        <Link href="/#how">How to order</Link>
        <Link href="/cart">Cart</Link>
        <Link href="/dashboard">Dashboard</Link>
      </div>
      <div>
        <span>Follow</span>
        <a href="https://www.instagram.com/strive.supps/" target="_blank" rel="noreferrer">
          @strive.supps
        </a>
        <p>Message us there with your order number and transfer receipt.</p>
      </div>
    </footer>
  );
}
