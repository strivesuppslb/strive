import { formatMoney, paymentLabel, type Brand, type StoreOrder } from "@repo/commerce";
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

function siteBaseUrl() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withProtocol).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

function parseRecipients(raw: string | undefined) {
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.includes("@"));
}

function formatOrderDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return `${new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Beirut",
    }).format(date)} (Beirut)`;
  } catch {
    return date.toUTCString();
  }
}

function splitProductName(raw: string): { title: string; options: string | null } {
  const trimmed = raw.trim();
  if (!trimmed.endsWith(")")) return { title: trimmed, options: null };
  const openIndex = trimmed.lastIndexOf(" (");
  if (openIndex <= 0) return { title: trimmed, options: null };
  const inside = trimmed.slice(openIndex + 2, -1).trim();
  if (!inside.includes(":")) return { title: trimmed, options: null };
  return {
    title: trimmed.slice(0, openIndex).trim(),
    options: inside,
  };
}

function buildTelHref(phone: string) {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : null;
}

function buildWhatsAppHref(phone: string, customerName: string, brandName: string, orderCode: string) {
  let digits = phone.replace(/\D/g, "");
  if (!digits || digits.length < 7) return null;
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.length === 8 && digits.startsWith("0")) {
    digits = `961${digits.slice(1)}`;
  } else if (digits.length === 7 || digits.length === 8) {
    digits = `961${digits}`;
  }
  const firstName = customerName.trim().split(/\s+/)[0] || "there";
  const text = encodeURIComponent(
    `Hi ${firstName}, thanks for your ${brandName} order #${orderCode}! We're confirming your delivery details.`,
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export function renderNewOrderEmail({ brand, order }: { brand: Brand; order: StoreOrder }) {
  const orderCode = order.id.slice(0, 8).toUpperCase();
  const totalFormatted = formatMoney(order.totalCents, brand.currency);
  const paymentText = paymentLabel(order.paymentMethod);
  const createdFormatted = formatOrderDate(order.createdAt);
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const itemCountLabel = `${totalUnits} ${totalUnits === 1 ? "item" : "items"}`;
  const baseUrl = siteBaseUrl();
  const dashboardOrdersUrl = `${baseUrl}/dashboard/orders`;
  const orderReceiptUrl = `${baseUrl}/orders/${order.id}`;
  const telHref = buildTelHref(order.phone);
  const waHref = buildWhatsAppHref(order.phone, order.customerName, brand.name, orderCode);
  const customerTypeLabel = order.isGuest ? "Guest checkout" : "Member account";

  const subject = `New Order #${orderCode} — ${totalFormatted} · ${order.customerName} (${paymentText})`;

  const preheader = `${totalFormatted} · ${itemCountLabel} · ${paymentText} · ${order.city} — ${order.customerName}`;

  const itemsHtml = order.items
    .map((item, index) => {
      const { title, options } = splitProductName(item.productName);
      const lineTotal = formatMoney(item.unitPriceCents * item.quantity, brand.currency);
      const unitFormatted = formatMoney(item.unitPriceCents, brand.currency);
      const borderTop = index === 0 ? "none" : "1px solid #27272a";
      const optionsHtml = options
        ? `<div style="margin-top:4px;font-size:12px;line-height:1.45;color:#a1a1aa;">${escapeHtml(options)}</div>`
        : "";
      const unitNoteHtml =
        item.quantity > 1
          ? `<div style="margin-top:3px;font-size:11px;line-height:1.4;color:#71717a;">${escapeHtml(unitFormatted)} each</div>`
          : "";

      return `
        <tr>
          <td style="padding:14px 0;border-top:${borderTop};vertical-align:top;width:44px;">
            <span class="txt-lime" style="display:inline-block;min-width:28px;padding:4px 7px;border-radius:6px;background-color:#18181b;background-image:linear-gradient(#18181b,#18181b);border:1px solid #7ce800;color:#7ce800;font-size:12px;font-weight:700;line-height:1;text-align:center;">${item.quantity}&times;</span>
          </td>
          <td style="padding:14px 12px 14px 8px;border-top:${borderTop};vertical-align:top;">
            <div class="txt-white" style="font-size:14px;font-weight:700;line-height:1.4;color:#ffffff;">${escapeHtml(title)}</div>
            ${optionsHtml}
            ${unitNoteHtml}
          </td>
          <td style="padding:14px 0;border-top:${borderTop};vertical-align:top;text-align:right;white-space:nowrap;">
            <div class="txt-white" style="font-size:14px;font-weight:700;line-height:1.4;color:#ffffff;">${escapeHtml(lineTotal)}</div>
          </td>
        </tr>`;
    })
    .join("");

  const promoDiscountRowHtml =
    order.promoCode && (order.discountCents ?? 0) > 0
      ? `
        <tr>
          <td colspan="2" style="padding:10px 0 6px 0;border-top:1px solid #27272a;font-size:13px;color:#a1a1aa;">
            Promo <strong class="txt-lime" style="color:#7ce800;">${escapeHtml(order.promoCode)}</strong>${
              order.promoDiscountPercent ? ` (-${order.promoDiscountPercent}%)` : ""
            }
          </td>
          <td class="txt-lime" style="padding:10px 0 6px 0;border-top:1px solid #27272a;text-align:right;font-size:13px;font-weight:700;color:#7ce800;white-space:nowrap;">
            -${escapeHtml(formatMoney(order.discountCents ?? 0, brand.currency))}
          </td>
        </tr>`
      : "";

  const transferNoticeHtml =
    order.paymentMethod === "transfer"
      ? `
        <tr>
          <td style="padding:0 24px 20px 24px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#18181b;background-image:linear-gradient(#18181b,#18181b);border:1px solid #27272a;border-left:3px solid #7ce800;border-radius:10px;">
              <tr>
                <td style="padding:12px 14px;font-size:13px;line-height:1.5;color:#e4e4e7;">
                  <strong class="txt-lime" style="color:#7ce800;">Wish transfer order:</strong> Watch WhatsApp for the customer&rsquo;s transfer receipt referencing <strong class="txt-white" style="color:#ffffff;">#${escapeHtml(orderCode)}</strong> before packing.
                </td>
              </tr>
            </table>
          </td>
        </tr>`
      : "";

  const notesHtml = order.notes?.trim()
    ? `
        <tr>
          <td style="padding:0 0 16px 0;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#121214;background-image:linear-gradient(#121214,#121214);border:1px solid #27272a;border-left:3px solid #7ce800;border-radius:14px;">
              <tr>
                <td style="padding:16px 18px;">
                  <div class="txt-lime" style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#7ce800;margin-bottom:6px;">Customer Notes</div>
                  <div class="txt-white" style="font-size:14px;line-height:1.55;color:#ffffff;white-space:pre-line;">${escapeHtml(order.notes.trim())}</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>`
    : "";

  const emailLinkHtml = order.email
    ? `<div style="margin-top:6px;font-size:13px;line-height:1.45;word-break:break-word;">
         <a href="mailto:${escapeHtml(order.email)}" style="color:#a1a1aa;text-decoration:none;">${escapeHtml(order.email)}</a>
       </div>`
    : "";

  const phoneDisplayHtml = telHref
    ? `<a href="${escapeHtml(telHref)}" class="txt-white" style="color:#ffffff;text-decoration:none;font-weight:600;">${escapeHtml(order.phone)}</a>`
    : `<span class="txt-white" style="color:#ffffff;font-weight:600;">${escapeHtml(order.phone)}</span>`;

  const secondaryButtonsHtml = [
    waHref
      ? `<a href="${escapeHtml(waHref)}" style="display:inline-block;padding:12px 18px;border-radius:999px;background-color:#18181b;background-image:linear-gradient(#18181b,#18181b);border:1px solid #7ce800;color:#7ce800;font-size:13px;font-weight:700;text-decoration:none;letter-spacing:0.02em;margin-right:8px;margin-bottom:8px;line-height:1;"><span class="txt-lime" style="color:#7ce800;">WhatsApp Customer</span></a>`
      : "",
    telHref
      ? `<a href="${escapeHtml(telHref)}" style="display:inline-block;padding:12px 18px;border-radius:999px;background-color:#18181b;background-image:linear-gradient(#18181b,#18181b);border:1px solid #27272a;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;letter-spacing:0.02em;margin-bottom:8px;line-height:1;"><span class="txt-white" style="color:#ffffff;">Call ${escapeHtml(order.phone)}</span></a>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>${escapeHtml(subject)}</title>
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
    @media only screen and (max-width: 580px) {
      .container { width: 100% !important; }
      .outer-pad { padding: 14px 10px 28px 10px !important; }
      .card-pad { padding-left: 18px !important; padding-right: 18px !important; }
      .stack-col { display: block !important; width: 100% !important; padding-left: 0 !important; padding-right: 0 !important; }
      .stack-gap { padding-top: 12px !important; }
      .hero-right { text-align: left !important; padding-top: 14px !important; }
      .total-value { font-size: 32px !important; }
    }
  </style>
</head>
<body class="body bg-canvas" style="margin:0;padding:0;background-color:#09090b;background-image:linear-gradient(#09090b,#09090b);color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="bg-canvas" style="background-color:#09090b;background-image:linear-gradient(#09090b,#09090b);">
    <tr>
      <td align="center" class="outer-pad" style="padding:28px 16px 40px 16px;">
        <table role="presentation" class="container" width="600" cellspacing="0" cellpadding="0" border="0" style="width:600px;max-width:600px;">

          <!-- Brand Header -->
          <tr>
            <td style="padding:0 4px 18px 4px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;">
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
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span class="txt-lime" style="display:inline-block;padding:6px 11px;border-radius:999px;background-color:#18181b;background-image:linear-gradient(#18181b,#18181b);border:1px solid #7ce800;color:#7ce800;font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;line-height:1;">New Order</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Hero Summary Card -->
          <tr>
            <td style="padding:0 0 16px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="bg-card" style="background-color:#121214;background-image:linear-gradient(#121214,#121214);border:1px solid #27272a;border-radius:16px;overflow:hidden;">
                <tr>
                  <td style="height:4px;background-color:#7ce800;background-image:linear-gradient(#7ce800,#7ce800);font-size:1px;line-height:1px;">&nbsp;</td>
                </tr>
                <tr>
                  <td class="card-pad" style="padding:24px 24px 18px 24px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td class="txt-lime" style="font-size:12px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#7ce800;">
                          Order #${escapeHtml(orderCode)}
                        </td>
                        <td align="right" style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#a1a1aa;">
                          ${escapeHtml(customerTypeLabel)}
                        </td>
                      </tr>
                    </table>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:14px;">
                      <tr>
                        <td class="stack-col" style="vertical-align:bottom;">
                          <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#a1a1aa;margin-bottom:4px;">Order Total</div>
                          <div class="total-value txt-white" style="font-size:38px;font-weight:800;letter-spacing:-0.02em;line-height:1.05;color:#ffffff;">${escapeHtml(totalFormatted)}</div>
                        </td>
                        <td class="stack-col hero-right" align="right" style="vertical-align:bottom;">
                          <div class="txt-white" style="display:inline-block;padding:6px 12px;border-radius:999px;background-color:#18181b;background-image:linear-gradient(#18181b,#18181b);border:1px solid #27272a;color:#ffffff;font-size:12px;font-weight:700;line-height:1.2;">
                            ${escapeHtml(paymentText)}
                          </div>
                          <div style="margin-top:8px;font-size:12px;line-height:1.4;color:#a1a1aa;">
                            ${escapeHtml(itemCountLabel)} &middot; ${escapeHtml(order.city)}
                          </div>
                        </td>
                      </tr>
                    </table>

                    <div style="margin-top:16px;padding-top:14px;border-top:1px solid #27272a;font-size:12px;line-height:1.45;color:#a1a1aa;">
                      Placed ${escapeHtml(createdFormatted)}
                    </div>
                  </td>
                </tr>
                ${transferNoticeHtml}
                <tr>
                  <td class="card-pad" style="padding:0 24px 22px 24px;">
                    <a class="btn-green" href="${escapeHtml(dashboardOrdersUrl)}" style="display:inline-block;padding:13px 22px;border-radius:999px;background-color:#7ce800;background-image:linear-gradient(#7ce800,#7ce800);color:#09090b;font-size:13px;font-weight:800;text-decoration:none;letter-spacing:0.03em;margin-right:8px;margin-bottom:8px;line-height:1;"><span class="btn-ink" style="color:#09090b;">Open Dashboard Orders &rarr;</span></a>${secondaryButtonsHtml}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Customer & Delivery Details -->
          <tr>
            <td style="padding:0 0 16px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td class="stack-col" width="50%" style="vertical-align:top;padding-right:7px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="bg-card" style="background-color:#121214;background-image:linear-gradient(#121214,#121214);border:1px solid #27272a;border-radius:14px;">
                      <tr>
                        <td style="padding:18px 18px 20px 18px;">
                          <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#a1a1aa;margin-bottom:10px;">Customer</div>
                          <div class="txt-white" style="font-size:16px;font-weight:700;line-height:1.35;color:#ffffff;">${escapeHtml(order.customerName)}</div>
                          <div style="margin-top:8px;font-size:14px;line-height:1.45;">${phoneDisplayHtml}</div>
                          ${emailLinkHtml}
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td class="stack-col stack-gap" width="50%" style="vertical-align:top;padding-left:7px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="bg-card" style="background-color:#121214;background-image:linear-gradient(#121214,#121214);border:1px solid #27272a;border-radius:14px;">
                      <tr>
                        <td style="padding:18px 18px 20px 18px;">
                          <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#a1a1aa;margin-bottom:10px;">Delivery Address</div>
                          <div class="txt-white" style="font-size:16px;font-weight:700;line-height:1.35;color:#ffffff;">${escapeHtml(order.city)}</div>
                          <div style="margin-top:8px;font-size:13px;line-height:1.55;color:#d4d4d8;">${escapeHtml(order.address)}</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${notesHtml}

          <!-- Itemized Order Table -->
          <tr>
            <td style="padding:0 0 18px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="bg-card" style="background-color:#121214;background-image:linear-gradient(#121214,#121214);border:1px solid #27272a;border-radius:16px;overflow:hidden;">
                <tr>
                  <td class="card-pad" style="padding:18px 24px 12px 24px;border-bottom:1px solid #27272a;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#a1a1aa;">Order Items</td>
                        <td align="right" class="txt-lime" style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#7ce800;">${escapeHtml(itemCountLabel)}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td class="card-pad" style="padding:4px 24px 8px 24px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      ${itemsHtml}
                      ${promoDiscountRowHtml}
                    </table>
                  </td>
                </tr>
                <tr>
                  <td class="card-pad" style="padding:16px 24px 18px 24px;background-color:#18181b;background-image:linear-gradient(#18181b,#18181b);border-top:1px solid #27272a;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="vertical-align:middle;">
                          <div class="txt-white" style="font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#ffffff;">Total Due</div>
                          <div style="margin-top:2px;font-size:12px;color:#a1a1aa;">${escapeHtml(paymentText)} &middot; No card charged online</div>
                        </td>
                        <td align="right" class="txt-white" style="vertical-align:middle;font-size:24px;font-weight:800;color:#ffffff;white-space:nowrap;">
                          ${escapeHtml(totalFormatted)}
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
            <td align="center" style="padding:4px 12px 0 12px;font-size:12px;line-height:1.6;color:#71717a;">
              <div>${escapeHtml(brand.name)} &middot; Automatic Storefront Order Alert</div>
              <div style="margin-top:4px;">
                <a href="${escapeHtml(dashboardOrdersUrl)}" style="color:#a1a1aa;text-decoration:underline;">Admin Orders</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(orderReceiptUrl)}" style="color:#a1a1aa;text-decoration:underline;">Order Receipt</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(baseUrl)}" style="color:#a1a1aa;text-decoration:underline;">Storefront</a>
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const itemsText = order.items
    .map((item) => {
      const lineTotal = formatMoney(item.unitPriceCents * item.quantity, brand.currency);
      return `- ${item.quantity}x ${item.productName} — ${lineTotal}`;
    })
    .join("\n");

  const text = [
    `NEW ORDER #${orderCode} — ${brand.name}`,
    `Total: ${totalFormatted} (${paymentText})`,
    `Placed: ${createdFormatted}`,
    `Type: ${customerTypeLabel}`,
    "",
    "CUSTOMER",
    `Name: ${order.customerName}`,
    `Phone: ${order.phone}`,
    ...(order.email ? [`Email: ${order.email}`] : []),
    "",
    "DELIVERY",
    `City: ${order.city}`,
    `Address: ${order.address}`,
    ...(order.notes?.trim() ? [`Notes: ${order.notes.trim()}`] : []),
    "",
    `ITEMS (${itemCountLabel})`,
    itemsText,
    ...(order.promoCode && (order.discountCents ?? 0) > 0
      ? [
          `PROMO: ${order.promoCode}${order.promoDiscountPercent ? ` (-${order.promoDiscountPercent}%)` : ""} — -${formatMoney(order.discountCents ?? 0, brand.currency)}`,
        ]
      : []),
    "",
    `TOTAL DUE: ${totalFormatted}`,
    "",
    `Dashboard: ${dashboardOrdersUrl}`,
    ...(waHref ? [`WhatsApp: ${waHref}`] : []),
  ].join("\n");

  return { subject, html, text };
}

export async function sendNewOrderNotification({
  brand,
  order,
}: {
  brand: Brand;
  order: StoreOrder;
}) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.warn("[order-email] RESEND_API_KEY is not set; skipping new order email.");
    return { sent: false as const, reason: "missing_api_key" as const };
  }

  const to = parseRecipients(process.env.ORDER_NOTIFICATION_TO);
  if (to.length === 0) {
    console.warn("[order-email] ORDER_NOTIFICATION_TO is not set; skipping new order email.");
    return { sent: false as const, reason: "missing_recipient" as const };
  }

  const from =
    process.env.ORDER_NOTIFICATION_FROM?.trim() || `${brand.name} Orders <orders@mail.strivesuppslb.com>`;

  const { subject, html, text } = renderNewOrderEmail({ brand, order });
  const resend = new Resend(apiKey);

  const { data, error } = await resend.emails.send({
    from,
    to,
    subject,
    html,
    text,
    ...(order.email ? { replyTo: order.email } : {}),
  });

  if (error) {
    console.error("[order-email] Resend failed:", error);
    return { sent: false as const, reason: "resend_error" as const, error };
  }

  return { sent: true as const, id: data?.id ?? null };
}
