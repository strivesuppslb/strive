import type { Brand } from "@repo/commerce";
import { Resend } from "resend";

const DEFAULT_SITE_URL = "https://www.strivesuppslb.com";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function canonicalSiteUrl(requestHost?: string | null) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    const withProtocol = /^https?:\/\//i.test(configured) ? configured : `https://${configured}`;
    try {
      const parsed = new URL(withProtocol);
      if (!/^(localhost|127\.0\.0\.1)$/i.test(parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
      // Fall through to host/default check.
    }
  }

  const host = requestHost?.trim();
  if (host && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
    return `https://${host}`;
  }

  return DEFAULT_SITE_URL;
}

function resolveSender(brandName: string) {
  const explicit = process.env.AUTH_EMAIL_FROM?.trim();
  if (explicit) return explicit;

  const orderFrom = process.env.ORDER_NOTIFICATION_FROM?.trim();
  if (orderFrom) {
    const match = orderFrom.match(/<([^>]+)>/);
    const addr = (match ? match[1] : orderFrom).trim();
    if (addr.includes("@")) {
      return `${brandName} <${addr}>`;
    }
  }

  return `${brandName} <orders@mail.strivesuppslb.com>`;
}

function renderBrandedAuthEmail({
  brand,
  badge,
  heading,
  greeting,
  body,
  ctaLabel,
  ctaUrl,
  note,
  footerHint,
  preheader,
}: {
  brand: Brand;
  badge: string;
  heading: string;
  greeting: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  note?: string;
  footerHint: string;
  preheader: string;
}) {
  const baseUrl = canonicalSiteUrl();

  const noteBlock = note
    ? `
      <tr>
        <td style="padding:18px 0 0 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#18181b;border:1px solid #27272a;border-left:3px solid #7ce800;border-radius:10px;">
            <tr>
              <td style="padding:12px 14px;font-size:13px;line-height:1.5;color:#e4e4e7;">
                ${escapeHtml(note)}
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>${escapeHtml(heading)} — ${escapeHtml(brand.name)}</title>
  <style>
    :root {
      color-scheme: dark;
      supported-color-schemes: dark;
    }
    u + .body .bg-canvas { background-color: #09090b !important; background-image: linear-gradient(#09090b, #09090b) !important; }
    u + .body .bg-card { background-color: #121214 !important; background-image: linear-gradient(#121214, #121214) !important; }
    u + .body .btn-green { background-color: #7ce800 !important; background-image: linear-gradient(#7ce800, #7ce800) !important; color: #09090b !important; }
    u + .body .btn-ink { color: #09090b !important; }
    u + .body .txt-white { color: #ffffff !important; }
    u + .body .txt-lime { color: #7ce800 !important; }
    @media (prefers-color-scheme: dark) {
      .bg-canvas { background-color: #09090b !important; background-image: linear-gradient(#09090b, #09090b) !important; }
      .bg-card { background-color: #121214 !important; background-image: linear-gradient(#121214, #121214) !important; }
      .btn-green { background-color: #7ce800 !important; background-image: linear-gradient(#7ce800, #7ce800) !important; color: #09090b !important; }
      .btn-ink { color: #09090b !important; }
      .txt-white { color: #ffffff !important; }
      .txt-lime { color: #7ce800 !important; }
    }
    @media only screen and (max-width: 560px) {
      .container { width: 100% !important; }
      .outer-pad { padding: 16px 12px 32px 12px !important; }
      .card-pad { padding: 24px 20px !important; }
      .cta-btn { display: block !important; text-align: center !important; }
    }
  </style>
</head>
<body class="body bg-canvas" style="margin:0;padding:0;background-color:#09090b;background-image:linear-gradient(#09090b,#09090b);color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="bg-canvas" style="background-color:#09090b;background-image:linear-gradient(#09090b,#09090b);">
    <tr>
      <td align="center" class="outer-pad" style="padding:36px 16px 48px 16px;">
        <table role="presentation" class="container" width="540" cellspacing="0" cellpadding="0" border="0" style="width:540px;max-width:540px;">

          <!-- Brand Header -->
          <tr>
            <td style="padding:0 4px 20px 4px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <a href="${escapeHtml(baseUrl)}" style="text-decoration:none;">
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td style="vertical-align:bottom;padding-right:3px;"><div style="width:4px;height:7px;background-color:#7ce800;background-image:linear-gradient(#7ce800,#7ce800);border-radius:1px;font-size:1px;line-height:1px;">&nbsp;</div></td>
                          <td style="vertical-align:bottom;padding-right:3px;"><div style="width:4px;height:12px;background-color:#7ce800;background-image:linear-gradient(#7ce800,#7ce800);border-radius:1px;font-size:1px;line-height:1px;">&nbsp;</div></td>
                          <td style="vertical-align:bottom;padding-right:3px;"><div style="width:4px;height:17px;background-color:#7ce800;background-image:linear-gradient(#7ce800,#7ce800);border-radius:1px;font-size:1px;line-height:1px;">&nbsp;</div></td>
                          <td style="vertical-align:bottom;padding-right:10px;"><div style="width:4px;height:22px;background-color:#7ce800;background-image:linear-gradient(#7ce800,#7ce800);border-radius:1px;font-size:1px;line-height:1px;">&nbsp;</div></td>
                          <td class="txt-white" style="vertical-align:middle;font-size:21px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#ffffff;line-height:1;">
                            ${escapeHtml(brand.name)}
                          </td>
                        </tr>
                      </table>
                    </a>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span class="txt-lime" style="display:inline-block;padding:6px 11px;border-radius:999px;background-color:#18181b;background-image:linear-gradient(#18181b,#18181b);border:1px solid #7ce800;color:#7ce800;font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;line-height:1;">${escapeHtml(badge)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Card -->
          <tr>
            <td>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="bg-card" style="background-color:#121214;background-image:linear-gradient(#121214,#121214);border:1px solid #27272a;border-radius:16px;overflow:hidden;">
                <tr>
                  <td style="height:4px;background-color:#7ce800;background-image:linear-gradient(#7ce800,#7ce800);font-size:1px;line-height:1px;">&nbsp;</td>
                </tr>
                <tr>
                  <td class="card-pad" style="padding:32px 30px 28px 30px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td class="txt-lime" style="font-size:13px;font-weight:700;color:#7ce800;letter-spacing:0.02em;padding-bottom:8px;">
                          ${escapeHtml(greeting)}
                        </td>
                      </tr>
                      <tr>
                        <td class="txt-white" style="font-size:26px;font-weight:800;letter-spacing:-0.02em;line-height:1.2;color:#ffffff;padding-bottom:12px;">
                          ${escapeHtml(heading)}
                        </td>
                      </tr>
                      <tr>
                        <td style="font-size:15px;line-height:1.6;color:#d4d4d8;padding-bottom:24px;">
                          ${escapeHtml(body)}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <a class="cta-btn btn-green" href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:14px 28px;border-radius:999px;background-color:#7ce800;background-image:linear-gradient(#7ce800,#7ce800);color:#09090b;font-size:14px;font-weight:800;letter-spacing:0.03em;text-decoration:none;line-height:1;"><span class="btn-ink" style="color:#09090b;">${escapeHtml(ctaLabel)} &rarr;</span></a>
                        </td>
                      </tr>
                      ${noteBlock}
                      <tr>
                        <td style="padding-top:24px;border-top:1px solid #27272a;margin-top:24px;">
                          <div style="padding-top:18px;font-size:12px;line-height:1.5;color:#71717a;">
                            Button not working? Copy and paste this link into your browser:
                          </div>
                          <div style="margin-top:6px;font-size:12px;line-height:1.5;word-break:break-all;">
                            <a href="${escapeHtml(ctaUrl)}" style="color:#a1a1aa;text-decoration:underline;">${escapeHtml(ctaUrl)}</a>
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding:20px 12px 0 12px;font-size:12px;line-height:1.6;color:#71717a;">
              <div>${escapeHtml(footerHint)}</div>
              <div style="margin-top:6px;">
                <a href="${escapeHtml(baseUrl)}" style="color:#a1a1aa;text-decoration:none;font-weight:600;">${escapeHtml(brand.name)}</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(baseUrl)}/shop" style="color:#a1a1aa;text-decoration:underline;">Shop</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(baseUrl)}/account" style="color:#a1a1aa;text-decoration:underline;">Account</a>
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `${brand.name} — ${heading}`,
    "",
    greeting,
    body,
    "",
    `${ctaLabel}: ${ctaUrl}`,
    ...(note ? ["", note] : []),
    "",
    footerHint,
  ].join("\n");

  return { html, text };
}

export async function sendBrandedVerificationEmail({
  brand,
  to,
  fullName,
  verifyUrl,
}: {
  brand: Brand;
  to: string;
  fullName?: string | null;
  verifyUrl: string;
}) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false as const, error: "missing_api_key" };
  }

  const firstName = fullName?.trim().split(/\s+/)[0];
  const greeting = firstName ? `Hi ${firstName},` : "Welcome to Strive,";

  const { html, text } = renderBrandedAuthEmail({
    brand,
    badge: "Verify Email",
    greeting,
    heading: "Confirm your email address",
    body: `Tap the button below to verify your ${brand.name} account so you can track orders and manage saved delivery addresses from any device.`,
    ctaLabel: "Verify Email Address",
    ctaUrl: verifyUrl,
    note: "Your account is already ready — you can place orders right away even before verifying.",
    footerHint: `You received this email because an account was created on ${brand.name}. If this wasn't you, you can safely ignore it.`,
    preheader: `Verify your ${brand.name} account in one tap.`,
  });

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: resolveSender(brand.name),
    to: [to],
    subject: `Verify your ${brand.name} email`,
    html,
    text,
  });

  if (error) {
    console.error("[auth-email] Verification email failed:", error);
    return { sent: false as const, error: error.message };
  }

  return { sent: true as const, error: null };
}

export async function sendBrandedPasswordResetEmail({
  brand,
  to,
  fullName,
  resetUrl,
}: {
  brand: Brand;
  to: string;
  fullName?: string | null;
  resetUrl: string;
}) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false as const, error: "missing_api_key" };
  }

  const firstName = fullName?.trim().split(/\s+/)[0];
  const greeting = firstName ? `Hi ${firstName},` : "Hi there,";

  const { html, text } = renderBrandedAuthEmail({
    brand,
    badge: "Password Reset",
    greeting,
    heading: "Reset your password",
    body: `We received a request to reset your ${brand.name} password. Tap the button below to choose a new password.`,
    ctaLabel: "Reset Password",
    ctaUrl: resetUrl,
    footerHint: `If you didn't request a password reset on ${brand.name}, you can safely ignore this email.`,
    preheader: `Reset your ${brand.name} password.`,
  });

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: resolveSender(brand.name),
    to: [to],
    subject: `Reset your ${brand.name} password`,
    html,
    text,
  });

  if (error) {
    console.error("[auth-email] Password reset email failed:", error);
    return { sent: false as const, error: error.message };
  }

  return { sent: true as const, error: null };
}
