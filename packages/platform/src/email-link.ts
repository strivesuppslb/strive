export function emailLink(next = "/account") {
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
}
