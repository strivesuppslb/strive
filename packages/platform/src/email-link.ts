const DEFAULT_SITE_URL = "https://www.strivesuppslb.com";

export function emailLink(next = "/account") {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const origin =
    configured && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(configured)
      ? configured.replace(/\/+$/, "")
      : typeof window !== "undefined" && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
        ? window.location.origin
        : DEFAULT_SITE_URL;
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}
