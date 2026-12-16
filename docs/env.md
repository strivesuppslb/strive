# Environment variables

Each store keeps its own env file next to that app. For Strive that file is `apps/strive/.env.local`. Next.js does not read a `.env` at the repo root.

Do not commit this file. It is already ignored.

Restart the dev server after you change it.

## Supabase

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
```

| Variable | What to paste | Where it is used |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL | Browser and server |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key, starts with `sb_publishable_` | Browser. Safe to expose. Row Level Security still applies. |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key, starts with `sb_secret_` | Server only. Creates and deletes dashboard users. Bypasses Row Level Security. |

The third name stays `SUPABASE_SERVICE_ROLE_KEY` in this repo. Paste the new secret key into it. Do not put that key in any variable that starts with `NEXT_PUBLIC_`.

### Where to copy them

1. Open the project in the [Supabase dashboard](https://supabase.com/dashboard).
2. Click **Connect** at the top of the project. It shows the project URL and the publishable key. Copy those into the first two variables.
3. Open **Project Settings → API Keys**. If you do not see a publishable key yet, open the **Publishable and secret API keys** tab and click **Create new API keys**. That does not remove older keys.
4. Reveal the **secret** key (`sb_secret_...`) and paste it into `SUPABASE_SERVICE_ROLE_KEY`.

There is no separate Settings → API page. URL and keys both live under **Connect** and **Project Settings → API Keys**.

Older projects may still show a long `anon` key and a long `service_role` key that start with `eyJ`. Those keep working until the end of 2026. Prefer the `sb_publishable_` and `sb_secret_` keys. If you only have the legacy `anon` key, you can put it in `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for now. The legacy `service_role` key can go in `SUPABASE_SERVICE_ROLE_KEY`.

### Email verification

Turn **Confirm email** off under **Authentication → Sign In / Providers → Email**. A new account can place an order immediately. Sign-up still sends a verification email, and **Forgot password** still sends a reset email.

Open **Authentication → URL Configuration** and set:

- Site URL: `http://localhost:3000` while you develop, and the live site URL in production.
- Redirect URLs: `http://localhost:3000/auth/callback` and `https://your-domain/auth/callback`.

Open **Authentication → Email Templates → Magic Link** and use this body so the link verifies the address from any device:

```html
<h2>Verify your email</h2>
<p>Confirm this email address. You can place an order before you open this link.</p>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Verify email</a></p>
```

The link returns to `/auth/callback`. A password reset still opens `/account/reset`.

### Each new website

Use the same three variables in that site's `.env.local`, plus `NEXT_PUBLIC_BRAND_SLUG` set to that store's slug. A new Supabase project gets a new URL and new keys. A site that shares this project reuses the same three Supabase values.

## SEO (Optional)

| Variable | Purpose | Default |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical base URL for `robots.txt`, `sitemap.xml`, canonical tags, Open Graph, and JSON-LD | `https://www.strivesuppslb.com` |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Google Search Console HTML `<meta name="google-site-verification">` token | *(omitted)* |

## Order Notification Emails (Resend)

Server-only variables used by `@repo/platform` to email the store owner whenever a signed-in or guest customer places an order. Never prefix `RESEND_API_KEY` with `NEXT_PUBLIC_`.

```bash
RESEND_API_KEY=re_...
ORDER_NOTIFICATION_TO=strivesuppslb@gmail.com
ORDER_NOTIFICATION_FROM="Strive Orders <orders@mail.strivesuppslb.com>"
```

| Variable | Purpose | Default |
| --- | --- | --- |
| `RESEND_API_KEY` | Resend API key with **Sending access** for your verified domain | *(notifications skipped if unset)* |
| `ORDER_NOTIFICATION_TO` | Recipient email address (or comma-separated list) for new-order alerts | *(notifications skipped if unset)* |
| `ORDER_NOTIFICATION_FROM` | Sender address on a domain verified in Resend | `Strive Orders <orders@mail.strivesuppslb.com>` |
