import { Mark } from "@/components/mark";
import {
  STORE_INSTAGRAM_HANDLE,
  STORE_INSTAGRAM_URL,
  STORE_PHONE_DISPLAY,
  STORE_WHATSAPP_HREF,
} from "@/lib/contact";
import Link from "next/link";

export function NotFoundCard() {
  return (
    <section className="nf-card">
      <div className="nf-blade" aria-hidden="true" />
      <div className="nf-code-wrap" aria-hidden="true">
        <span className="nf-code">404</span>
        <div className="nf-emblem">
          <Mark size={40} />
        </div>
      </div>

      <p className="eyebrow-pill">Error 404 · Page not found</p>
      <h1>Off the rack.</h1>
      <p className="nf-copy">
        The page, product, or order link you’re looking for doesn’t exist or is no longer available. Head back to the
        store to keep building your stack.
      </p>

      <div className="nf-actions">
        <Link className="lime-button" href="/shop">
          Shop all formulas →
        </Link>
        <Link className="ghost-button" href="/">
          Back to home
        </Link>
      </div>

      <p className="nf-help">
        Looking for an order? Reach us on{" "}
        <a className="inline-contact-link" href={STORE_WHATSAPP_HREF} target="_blank" rel="noreferrer">
          WhatsApp ({STORE_PHONE_DISPLAY})
        </a>{" "}
        or{" "}
        <a className="inline-contact-link" href={STORE_INSTAGRAM_URL} target="_blank" rel="noreferrer">
          {STORE_INSTAGRAM_HANDLE}
        </a>
        .
      </p>
    </section>
  );
}
