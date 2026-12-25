"use client";

import {
  applyPromoDiscount,
  cartLineKey,
  formatMoney,
  optionLabel,
  paymentLabel,
  type Brand,
  type Product,
  type Profile,
  type SavedAddress,
} from "@repo/commerce";
import { deleteMyAddress, saveMyAddress } from "@repo/platform/actions/account";
import { placeGuestOrder, placeOrder, validatePromoCode } from "@repo/platform/actions/store";
import { CustomerAuth } from "@repo/platform/customer-auth";
import { PhoneField } from "@repo/platform/phone-field";
import { useCart } from "@/components/cart-provider";
import { Mark } from "@/components/mark";
import {
  STORE_PHONE_DISPLAY,
  STORE_PHONE_HREF,
  STORE_WHATSAPP_HREF,
  WISH_PHONE_DISPLAY,
} from "@/lib/contact";
import { productAltText } from "@/lib/seo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type CheckoutTab = "guest" | "signin" | "signup";

const ADDRESS_LABELS = ["Home", "Work", "Gym", "Other"] as const;

function guestAddressStorageKey(brandSlug: string) {
  return `strive:addresses:${brandSlug}`;
}

function guestContactStorageKey(brandSlug: string) {
  return `strive:guest-contact:${brandSlug}`;
}

function readGuestAddresses(brandSlug: string): SavedAddress[] {
  try {
    const raw = window.localStorage.getItem(guestAddressStorageKey(brandSlug));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedAddress =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.phone === "string" &&
        typeof item.city === "string" &&
        typeof item.address === "string",
    );
  } catch {
    return [];
  }
}

function writeGuestAddresses(brandSlug: string, list: SavedAddress[]) {
  try {
    window.localStorage.setItem(guestAddressStorageKey(brandSlug), JSON.stringify(list));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function readGuestContact(brandSlug: string): { fullName: string; email: string } {
  try {
    const raw = window.localStorage.getItem(guestContactStorageKey(brandSlug));
    if (!raw) return { fullName: "", email: "" };
    const parsed = JSON.parse(raw);
    return {
      fullName: typeof parsed?.fullName === "string" ? parsed.fullName : "",
      email: typeof parsed?.email === "string" ? parsed.email : "",
    };
  } catch {
    return { fullName: "", email: "" };
  }
}

function writeGuestContact(brandSlug: string, fullName: string, email: string) {
  try {
    window.localStorage.setItem(
      guestContactStorageKey(brandSlug),
      JSON.stringify({ fullName: fullName.trim(), email: email.trim() }),
    );
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function upsertLocalAddress(
  current: SavedAddress[],
  input: { label: string; phone: string; city: string; address: string; notes: string },
): { list: SavedAddress[]; savedId: string } {
  const cityKey = input.city.trim().toLowerCase();
  const addressKey = input.address.trim().toLowerCase();
  const existing = current.find(
    (item) =>
      item.city.trim().toLowerCase() === cityKey &&
      item.address.trim().toLowerCase() === addressKey,
  );
  const id =
    existing?.id ??
    (typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `addr-${Date.now()}`);

  const updated: SavedAddress = {
    id,
    label: input.label.trim() || existing?.label || "",
    phone: input.phone.trim(),
    city: input.city.trim(),
    address: input.address.trim(),
    notes: input.notes.trim() || null,
    isDefault: true,
  };

  const rest = current
    .filter((item) => item.id !== id)
    .map((item) => ({ ...item, isDefault: false }));

  return { list: [updated, ...rest].slice(0, 8), savedId: id };
}

function CashIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.75" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7 9.5h.01M17 14.5h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function TransferIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 9h14l-3.5-3.5M20 15H6l3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckMark() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 13l4 4L19 7"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-8 0 1 12a1 1 0 0 0 1 .9h6a1 1 0 0 0 1-.9l1-12"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 12h14m-6-6 6 6-6 6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="7" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function CheckoutForm({
  profile,
  brand,
  products = [],
  savedAddresses = [],
  configured,
}: {
  profile: Profile | null;
  brand: Brand;
  products?: Product[];
  savedAddresses?: SavedAddress[];
  configured: boolean;
}) {
  const { items, count, totalCents, clear } = useCart();
  const router = useRouter();

  const [tab, setTab] = useState<CheckoutTab>("guest");
  const [method, setMethod] = useState<"cash" | "transfer">("cash");
  const [error, setError] = useState<string | null>(null);
  const [orderStage, setOrderStage] = useState<"idle" | "submitting" | "redirecting">("idle");
  const [signupNote, setSignupNote] = useState<string | null>(null);

  // Saved addresses (DB-backed for signed-in users, localStorage-backed for guests)
  const [addresses, setAddresses] = useState<SavedAddress[]>(profile ? savedAddresses : []);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    profile ? (savedAddresses[0]?.id ?? null) : null,
  );
  const [addingAddress, setAddingAddress] = useState<boolean>(
    profile ? savedAddresses.length === 0 : true,
  );
  const [addressBusy, setAddressBusy] = useState<string | null>(null);

  // New-address form state
  const [label, setLabel] = useState<string>("");
  const [phone, setPhone] = useState<string>(profile?.phone ?? "");
  const [city, setCity] = useState<string>("");
  const [address, setAddress] = useState<string>("");
  const [notes, setNotes] = useState<string>(
    profile ? (savedAddresses[0]?.notes ?? "") : "",
  );
  const [saveForNextTime, setSaveForNextTime] = useState<boolean>(true);

  // Guest contact state
  const [guestName, setGuestName] = useState<string>("");
  const [guestEmail, setGuestEmail] = useState<string>("");

  // Promo code state
  const [promoInput, setPromoInput] = useState<string>("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountPercent: number;
  } | null>(null);
  const [promoBusy, setPromoBusy] = useState<boolean>(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  const pending = orderStage !== "idle";
  const { discountCents, totalCents: finalTotalCents } = applyPromoDiscount(
    totalCents,
    appliedPromo?.discountPercent ?? 0,
  );
  const productMap = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  // Sync signed-in addresses when profile / server props update (e.g. right after Sign in)
  useEffect(() => {
    if (profile) {
      queueMicrotask(() => {
        setAddresses(savedAddresses);
        const first = savedAddresses[0] ?? null;
        setSelectedAddressId((prev) =>
          prev && savedAddresses.some((item) => item.id === prev) ? prev : (first?.id ?? null),
        );
        setAddingAddress(savedAddresses.length === 0);
        setPhone((prev) => prev || profile.phone || "");
        if (first) setNotes(first.notes ?? "");
      });
      return;
    }

    const stored = readGuestAddresses(brand.slug);
    const contact = readGuestContact(brand.slug);
    queueMicrotask(() => {
      setAddresses(stored);
      setSelectedAddressId(stored[0]?.id ?? null);
      setAddingAddress(stored.length === 0);
      if (stored[0]?.notes) setNotes(stored[0].notes);
      if (contact.fullName) setGuestName(contact.fullName);
      if (contact.email) setGuestEmail(contact.email);
    });
  }, [profile, savedAddresses, brand.slug]);

  useEffect(() => {
    const notice = sessionStorage.getItem("verify-email-notice");
    if (!notice) return;
    sessionStorage.removeItem("verify-email-notice");
    const text =
      notice === "sent"
        ? "Verification email sent."
        : "Account created.";
    queueMicrotask(() => setSignupNote(text));
  }, []);

  if (items.length === 0 && orderStage === "idle") {
    return (
      <section className="cart-empty-hero">
        <div className="cart-empty-emblem" aria-hidden="true">
          <Mark size={38} />
        </div>
        <p className="eyebrow">Checkout · 0 items</p>
        <h1>Your bag is empty</h1>
        <div className="cart-empty-actions">
          <Link className="lime-button" href="/shop">
            Shop formulas
            <ArrowRightIcon />
          </Link>
          <Link className="ghost-button" href="/">
            Home
          </Link>
        </div>
      </section>
    );
  }

  const selectedAddress =
    !addingAddress && selectedAddressId
      ? (addresses.find((item) => item.id === selectedAddressId) ?? null)
      : null;

  const initials = profile
    ? profile.fullName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("") || "S"
    : "";

  async function handleApplyPromo() {
    const cleaned = promoInput.trim().toUpperCase();
    if (!cleaned) {
      setPromoError("Enter a promo code.");
      return;
    }
    setPromoBusy(true);
    setPromoError(null);
    const result = await validatePromoCode(cleaned);
    setPromoBusy(false);
    if (!result.valid || !result.code || typeof result.discountPercent !== "number") {
      setPromoError(result.error ?? "Invalid promo code.");
      return;
    }
    setAppliedPromo({ code: result.code, discountPercent: result.discountPercent });
    setPromoInput("");
    setPromoError(null);
  }

  async function handleSaveAddressOnly() {
    setError(null);
    const cleanPhone = phone.trim();
    const cleanCity = city.trim();
    const cleanAddress = address.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, "");
    if (cleanPhone.length < 6 || phoneDigits.length < 7 || cleanCity.length < 2 || cleanAddress.length < 4) {
      setError("Enter a valid phone, city, and address.");
      return;
    }

    if (profile) {
      setAddressBusy("save");
      const result = await saveMyAddress({
        label,
        phone: cleanPhone,
        city: cleanCity,
        address: cleanAddress,
        notes,
        isDefault: true,
      });
      setAddressBusy(null);
      if (result.error || !result.addressId) {
        setError(result.error ?? "Could not save address.");
        return;
      }
      const next: SavedAddress = {
        id: result.addressId,
        label: label.trim(),
        phone: cleanPhone,
        city: cleanCity,
        address: cleanAddress,
        notes: notes.trim() || null,
        isDefault: true,
      };
      setAddresses((prev) => [
        next,
        ...prev.filter((item) => item.id !== next.id).map((item) => ({ ...item, isDefault: false })),
      ]);
      setSelectedAddressId(next.id);
      setAddingAddress(false);
      setLabel("");
      setCity("");
      setAddress("");
      router.refresh();
      return;
    }

    const { list, savedId } = upsertLocalAddress(addresses, {
      label,
      phone: cleanPhone,
      city: cleanCity,
      address: cleanAddress,
      notes,
    });
    writeGuestAddresses(brand.slug, list);
    setAddresses(list);
    setSelectedAddressId(savedId);
    setAddingAddress(false);
    setLabel("");
    setCity("");
    setAddress("");
  }

  async function handleDeleteAddress(id: string) {
    setError(null);
    if (profile) {
      setAddressBusy(id);
      const result = await deleteMyAddress(id);
      setAddressBusy(null);
      if (result.error) {
        setError(result.error);
        return;
      }
    }

    const remaining = addresses.filter((item) => item.id !== id);
    if (!profile) {
      writeGuestAddresses(brand.slug, remaining);
    }
    setAddresses(remaining);
    if (selectedAddressId === id) {
      const next = remaining[0] ?? null;
      setSelectedAddressId(next?.id ?? null);
      if (next) setNotes(next.notes ?? "");
    }
    if (remaining.length === 0) {
      setAddingAddress(true);
      setNotes("");
      setPhone(profile?.phone ?? "");
    }
    if (profile) router.refresh();
  }

  async function handleSubmitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const deliveryPhone = selectedAddress ? selectedAddress.phone : phone.trim();
    const deliveryCity = selectedAddress ? selectedAddress.city : city.trim();
    const deliveryAddress = selectedAddress ? selectedAddress.address : address.trim();
    const deliveryNotes = notes.trim();
    const phoneDigits = deliveryPhone.replace(/\D/g, "");

    if (deliveryPhone.length < 6 || phoneDigits.length < 7 || deliveryCity.length < 2 || deliveryAddress.length < 4) {
      setError("Check your phone, city, and address.");
      return;
    }

    setOrderStage("submitting");

    const orderItems = items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      options: item.options ?? [],
    }));

    if (profile) {
      const result = await placeOrder({
        phone: deliveryPhone,
        city: deliveryCity,
        address: deliveryAddress,
        notes: deliveryNotes,
        paymentMethod: method,
        items: orderItems,
        promoCode: appliedPromo?.code,
        saveAddress: !selectedAddress && saveForNextTime,
        addressLabel: label.trim(),
      });

      if (result.error || !result.orderId) {
        setOrderStage("idle");
        setError(result.error ?? "Could not place the order.");
        return;
      }

      setOrderStage("redirecting");
      clear();
      router.push(`/orders/${result.orderId}`);
      return;
    }

    const result = await placeGuestOrder({
      fullName: guestName.trim(),
      email: guestEmail.trim(),
      phone: deliveryPhone,
      city: deliveryCity,
      address: deliveryAddress,
      notes: deliveryNotes,
      paymentMethod: method,
      items: orderItems,
      promoCode: appliedPromo?.code,
    });

    if (result.error || !result.orderId) {
      setOrderStage("idle");
      setError(result.error ?? "Could not place the order.");
      return;
    }

    writeGuestContact(brand.slug, guestName, guestEmail);
    if (!selectedAddress && saveForNextTime) {
      const { list } = upsertLocalAddress(addresses, {
        label,
        phone: deliveryPhone,
        city: deliveryCity,
        address: deliveryAddress,
        notes: deliveryNotes,
      });
      writeGuestAddresses(brand.slug, list);
    }

    setOrderStage("redirecting");
    clear();
    router.push(`/orders/${result.orderId}`);
  }

  const showCheckoutForm = Boolean(profile) || tab === "guest";

  return (
    <div className="checkout-wrap">
      <header className="checkout-head">
        <h1>Checkout</h1>
        <Link href="/cart" className="checkout-back-btn">
          ← Back to bag
        </Link>
      </header>

      <section className="checkout-layout">
        <div className="checkout-main">
          {profile ? (
            <>
              <div className="checkout-identity">
                <div className="checkout-avatar" aria-hidden="true">
                  {initials}
                </div>
                <div className="checkout-identity-copy">
                  <strong>{profile.fullName}</strong>
                  <span>{profile.email}</span>
                </div>
                <span className="checkout-signed-pill">Signed in</span>
              </div>
              {signupNote ? <p className="form-note checkout-banner-note">{signupNote}</p> : null}
            </>
          ) : (
            <div className="checkout-seg-tabs" role="tablist" aria-label="Checkout method">
              {(
                [
                  { id: "guest", label: "Guest" },
                  { id: "signin", label: "Sign in" },
                  { id: "signup", label: "Sign up" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  data-active={tab === item.id}
                  onClick={() => {
                    setTab(item.id);
                    setError(null);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {!showCheckoutForm ? (
            <div className="checkout-section checkout-auth-card">
              <CustomerAuth
                key={tab}
                embedded
                forcedMode={tab === "signup" ? "signup" : "signin"}
                configured={configured}
              />
            </div>
          ) : (
            <form className="checkout-form" onSubmit={handleSubmitOrder}>
              {!profile ? (
                <div className="checkout-section">
                  <div className="checkout-section-head">
                    <h2>Contact</h2>
                  </div>
                  <div className="checkout-field-row">
                    <label>
                      Full name
                      <input
                        name="fullName"
                        required
                        minLength={2}
                        maxLength={80}
                        autoComplete="name"
                        placeholder="Full name"
                        value={guestName}
                        onChange={(event) => setGuestName(event.target.value)}
                      />
                    </label>
                    <label>
                      Email
                      <input
                        name="email"
                        type="email"
                        required
                        maxLength={160}
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={guestEmail}
                        onChange={(event) => setGuestEmail(event.target.value)}
                      />
                    </label>
                  </div>
                </div>
              ) : null}

              <div className="checkout-section">
                <div className="checkout-section-head">
                  <h2>Delivery</h2>
                  {addresses.length > 0 ? (
                    addingAddress ? (
                      <button
                        type="button"
                        className="checkout-chip-btn"
                        onClick={() => {
                          setAddingAddress(false);
                          setError(null);
                          if (!selectedAddressId && addresses[0]) {
                            setSelectedAddressId(addresses[0].id);
                            setNotes(addresses[0].notes ?? "");
                          }
                        }}
                      >
                        Saved addresses
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="checkout-chip-btn"
                        onClick={() => {
                          setAddingAddress(true);
                          setError(null);
                          setLabel("");
                          setCity("");
                          setAddress("");
                          setNotes("");
                          setPhone(profile?.phone ?? addresses[0]?.phone ?? "");
                        }}
                      >
                        <PlusIcon />
                        Add address
                      </button>
                    )
                  ) : null}
                </div>

                {addresses.length > 0 && !addingAddress ? (
                  <>
                    <div className="address-list" role="radiogroup" aria-label="Saved addresses">
                      {addresses.map((item) => {
                        const active = item.id === selectedAddressId;
                        return (
                          <div
                            key={item.id}
                            className="address-card"
                            data-active={active}
                            role="radio"
                            aria-checked={active}
                            tabIndex={0}
                            onClick={() => {
                              setSelectedAddressId(item.id);
                              setNotes(item.notes ?? "");
                              setError(null);
                            }}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                setSelectedAddressId(item.id);
                                setNotes(item.notes ?? "");
                                setError(null);
                              }
                            }}
                          >
                            <span className="address-card-radio" aria-hidden="true">
                              {active ? <CheckMark /> : null}
                            </span>

                            <div className="address-card-body">
                              <div className="address-card-top">
                                {item.label ? (
                                  <span className="address-tag">{item.label}</span>
                                ) : (
                                  <span className="address-pin" aria-hidden="true">
                                    <MapPinIcon />
                                  </span>
                                )}
                                <strong>{item.city}</strong>
                              </div>
                              <p className="address-card-line">{item.address}</p>
                              <span className="address-card-phone">{item.phone}</span>
                            </div>

                            <button
                              type="button"
                              className="address-delete-btn"
                              aria-label={`Remove ${item.city} address`}
                              disabled={addressBusy === item.id}
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleDeleteAddress(item.id);
                              }}
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <label className="checkout-notes-label">
                      Notes
                      <input
                        name="notes"
                        maxLength={500}
                        placeholder="Optional — gate code or preferred time"
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <div className="address-label-pills" role="group" aria-label="Address label">
                      {ADDRESS_LABELS.map((preset) => {
                        const active = label === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            className="address-label-pill"
                            data-active={active}
                            onClick={() => setLabel(active ? "" : preset)}
                          >
                            {preset}
                          </button>
                        );
                      })}
                    </div>

                    <div className="checkout-field-row">
                      <PhoneField value={phone} onChange={setPhone} />
                      <label>
                        City
                        <input
                          name="city"
                          required
                          minLength={2}
                          maxLength={80}
                          autoComplete="address-level2"
                          placeholder="City or area"
                          value={city}
                          onChange={(event) => setCity(event.target.value)}
                        />
                      </label>
                    </div>

                    <label>
                      Address
                      <input
                        name="address"
                        required
                        minLength={4}
                        maxLength={240}
                        autoComplete="street-address"
                        placeholder="Street, building, floor, landmark"
                        value={address}
                        onChange={(event) => setAddress(event.target.value)}
                      />
                    </label>

                    <label>
                      Notes
                      <input
                        name="notes"
                        maxLength={500}
                        placeholder="Optional — gate code or preferred time"
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                      />
                    </label>

                    <div className="address-save-bar">
                      <label className="checkout-check">
                        <input
                          type="checkbox"
                          checked={saveForNextTime}
                          onChange={(event) => setSaveForNextTime(event.target.checked)}
                        />
                        <span className="checkout-check-box" aria-hidden="true">
                          {saveForNextTime ? <CheckMark /> : null}
                        </span>
                        <span>Save address for next time</span>
                      </label>

                      <button
                        type="button"
                        className="checkout-save-inline-btn"
                        disabled={addressBusy === "save"}
                        onClick={() => void handleSaveAddressOnly()}
                      >
                        {addressBusy === "save" ? "Saving…" : "Save address"}
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div className="checkout-section">
                <div className="checkout-section-head">
                  <h2>Payment</h2>
                </div>

                <fieldset className="pay-grid">
                  <legend className="sr-only">Payment method</legend>
                  {(["cash", "transfer"] as const).map((value) => {
                    const active = method === value;
                    return (
                      <label key={value} className="pay-card" data-active={active}>
                        <input
                          type="radio"
                          name="payment"
                          checked={active}
                          onChange={() => setMethod(value)}
                        />
                        <div className="pay-card-top">
                          <span className="pay-card-icon">
                            {value === "cash" ? <CashIcon /> : <TransferIcon />}
                          </span>
                          <span className="pay-card-radio" aria-hidden="true">
                            {active ? <CheckMark /> : null}
                          </span>
                        </div>
                        <strong>{paymentLabel(value)}</strong>
                        <span className="pay-card-desc">
                          {value === "cash"
                            ? "Pay on delivery"
                            : `Wish · ${WISH_PHONE_DISPLAY}`}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>

                {method === "transfer" ? (
                  <div className="note wise-note">
                    <p>{brand.transferInstructions}</p>
                    <div className="wise-note-links">
                      <a href={STORE_WHATSAPP_HREF} target="_blank" rel="noreferrer">
                        WhatsApp receipt
                      </a>
                      <a href={STORE_PHONE_HREF}>Call {STORE_PHONE_DISPLAY}</a>
                    </div>
                  </div>
                ) : null}
              </div>

              {error ? (
                <p className="checkout-error-box" role="alert">
                  {error}
                </p>
              ) : null}

              <button
                className="checkout-submit-btn"
                type="submit"
                disabled={pending || (!profile && !configured)}
              >
                <span>
                  {!profile && !configured
                    ? "Connect Supabase to order"
                    : pending
                      ? "Confirming…"
                      : `Confirm order · ${formatMoney(finalTotalCents, brand.currency)}`}
                </span>
                {pending ? null : (
                  <span className="checkout-submit-arrow" aria-hidden="true">
                    <ArrowRightIcon />
                  </span>
                )}
              </button>
            </form>
          )}
        </div>

        <aside className="checkout-summary">
          <div className="cart-summary-accent" aria-hidden="true" />
          <div className="checkout-summary-head">
            <div>
              <p className="eyebrow">Order summary</p>
              <span className="checkout-summary-count">
                {count} {count === 1 ? "item" : "items"}
              </span>
            </div>
            <Link href="/cart" className="checkout-edit-link">
              Edit
            </Link>
          </div>

          <ul className="checkout-summary-items">
            {items.map((item) => {
              const key = cartLineKey(item.productId, item.options ?? []);
              const product = productMap.get(item.productId);
              const thumb = product?.imageUrl ?? null;
              const optionsText = optionLabel(item.options ?? []);

              return (
                <li key={key} className="checkout-summary-item">
                  <div className="checkout-item-thumb">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb}
                        alt={productAltText(item)}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <Mark size={18} />
                    )}
                    <span className="checkout-item-qty">{item.quantity}</span>
                  </div>
                  <div className="checkout-item-info">
                    <strong>{item.name}</strong>
                    {optionsText ? <em>{optionsText}</em> : <em>{item.category}</em>}
                  </div>
                  <span className="checkout-item-price">
                    {formatMoney(item.priceCents * item.quantity, brand.currency)}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="checkout-promo-box">
            {appliedPromo ? (
              <div className="checkout-promo-applied">
                <div className="checkout-promo-applied-info">
                  <TagIcon />
                  <strong>{appliedPromo.code}</strong>
                  <span className="checkout-promo-badge">-{appliedPromo.discountPercent}%</span>
                </div>
                <button
                  type="button"
                  className="checkout-promo-remove"
                  aria-label="Remove promo code"
                  onClick={() => {
                    setAppliedPromo(null);
                    setPromoError(null);
                  }}
                >
                  Remove
                </button>
              </div>
            ) : (
              <>
                <div className="checkout-promo-row">
                  <input
                    className="checkout-promo-input"
                    type="text"
                    value={promoInput}
                    maxLength={40}
                    placeholder="Promo code"
                    aria-label="Promo code"
                    onChange={(event) => {
                      setPromoInput(event.target.value.toUpperCase());
                      if (promoError) setPromoError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void handleApplyPromo();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="checkout-promo-btn"
                    disabled={promoBusy || !promoInput.trim()}
                    onClick={() => void handleApplyPromo()}
                  >
                    {promoBusy ? "…" : "Apply"}
                  </button>
                </div>
                {promoError ? (
                  <p className="checkout-promo-error" role="alert">
                    {promoError}
                  </p>
                ) : null}
              </>
            )}
          </div>

          <dl className="cart-summary-rows">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatMoney(totalCents, brand.currency)}</dd>
            </div>
            {appliedPromo && discountCents > 0 ? (
              <div>
                <dt>
                  Promo ({appliedPromo.code} · -{appliedPromo.discountPercent}%)
                </dt>
                <dd className="cart-free-tag">-{formatMoney(discountCents, brand.currency)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Payment</dt>
              <dd>{paymentLabel(method)}</dd>
            </div>
          </dl>

          <div className="cart-summary-total">
            <span>Total</span>
            <strong>{formatMoney(finalTotalCents, brand.currency)}</strong>
          </div>
        </aside>
      </section>

      {orderStage !== "idle" ? (
        <div
          className="checkout-processing-backdrop"
          role="status"
          aria-live="assertive"
          aria-busy={orderStage === "submitting"}
        >
          <div className="checkout-processing-card" data-stage={orderStage}>
            <div className="checkout-processing-emblem" aria-hidden="true">
              {orderStage === "redirecting" ? (
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <>
                  <span className="checkout-spinner-ring" />
                  <Mark size={26} />
                </>
              )}
            </div>
            <h2>{orderStage === "redirecting" ? "Order confirmed" : "Confirming order…"}</h2>
            <p className="checkout-processing-copy">
              {orderStage === "redirecting"
                ? "Opening your receipt…"
                : "Reserving your items…"}
            </p>
            <div className="checkout-processing-bar" aria-hidden="true">
              <span />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
