import { BrandLockup } from "@/components/mark";
import {
  STORE_INSTAGRAM_HANDLE,
  STORE_INSTAGRAM_URL,
  STORE_PHONE_DISPLAY,
  STORE_PHONE_HREF,
  STORE_WHATSAPP_HREF,
} from "@/lib/contact";
import Link from "next/link";

export function SiteFooter({
  groups,
}: {
  groups: { slug: string; name: string; terms: { slug: string; name: string }[] }[];
}) {
  return (
    <footer className="site-footer-band">
      <div className="site-footer">
        <div className="footer-brand">
          <Link href="/" className="wordmark" aria-label="Strive home">
            <BrandLockup tone="dark" />
          </Link>
          <p>
            Authentic gym supplements in Lebanon for athletes who train hard — stocked fresh from trusted global
            brands and delivered nationwide with cash on delivery or Wish transfer.
          </p>
        </div>
        <div className="footer-shop">
          <span>Shop</span>
          <Link href="/shop">All products</Link>
          {groups
            .filter((group) => group.terms.length > 0)
            .map((group) => (
              <details key={group.slug} className="footer-group-toggle">
                <summary>
                  <span>{group.name}</span>
                  <svg className="footer-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                    <path
                      d="M2.5 4.5 6 8l3.5-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </summary>
                <div className="footer-group-links">
                  {group.terms.map((term) => (
                    <Link key={`${group.slug}-${term.slug}`} href={`/shop?${group.slug}=${term.slug}`}>
                      {term.name}
                    </Link>
                  ))}
                </div>
              </details>
            ))}
        </div>
        <div>
          <span>Account</span>
          <Link href="/account">Profile &amp; Orders</Link>
          <Link href="/cart">Cart</Link>
          <Link href="/checkout">Checkout</Link>
        </div>
        <div className="footer-connect">
          <span>Contact</span>
          <a className="footer-contact-link" href={STORE_PHONE_HREF}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.35 1.9.68 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.33 1.85.56 2.81.68A2 2 0 0 1 22 16.92Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {STORE_PHONE_DISPLAY}
          </a>
          <a
            className="footer-contact-link"
            href={STORE_WHATSAPP_HREF}
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            WhatsApp {STORE_PHONE_DISPLAY}
          </a>
          <a
            className="footer-contact-link"
            href={STORE_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
            </svg>
            {STORE_INSTAGRAM_HANDLE}
          </a>
        </div>
      </div>
      <div className="site-footer-bottom">
        <p>© {new Date().getFullYear()} Strive Performance Nutrition Lebanon. All rights reserved.</p>
        <p>Authentic Sports Supplements · Lebanon</p>
      </div>
    </footer>
  );
}
