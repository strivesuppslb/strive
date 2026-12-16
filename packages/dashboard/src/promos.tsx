"use client";

import type { PromoCode } from "@repo/commerce";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RowDelete } from "./confirm";
import { Icon } from "./icons";

type ActionResult = { error: string | null };
type ExpiryMode = "days" | "date" | "never" | "keep";

const DISCOUNT_PRESETS = [10, 15, 20, 30, 50] as const;
const DAY_PRESETS = [3, 7, 10, 30] as const;

function toDateInputValue(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function formatExpiry(iso: string | null) {
  if (!iso) return { primary: "No expiry", secondary: "", expired: false };
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { primary: "—", secondary: "", expired: false };
  const diffMs = date.getTime() - Date.now();
  const formattedDate = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  if (diffMs <= 0) {
    return { primary: "Expired", secondary: formattedDate, expired: true };
  }
  const daysLeft = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return {
    primary: daysLeft === 1 ? "In 1 day" : `In ${daysLeft} days`,
    secondary: formattedDate,
    expired: false,
  };
}

export function PromoManager({
  promos,
  saveAction,
  toggleAction,
  deleteAction,
}: {
  promos: PromoCode[];
  saveAction: (formData: FormData) => Promise<ActionResult>;
  toggleAction: (id: string, isActive: boolean) => Promise<ActionResult>;
  deleteAction: (id: string) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<PromoCode | null>(null);
  const [code, setCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState("15");
  const [expiryMode, setExpiryMode] = useState<ExpiryMode>("days");
  const [expiresInDays, setExpiresInDays] = useState("10");
  const [expiresOnDate, setExpiresOnDate] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setEditing(null);
    setCode("");
    setDiscountPercent("15");
    setExpiryMode("days");
    setExpiresInDays("10");
    setExpiresOnDate("");
    setIsActive(true);
    setError(null);
  }

  function startEdit(promo: PromoCode) {
    setEditing(promo);
    setCode(promo.code);
    setDiscountPercent(String(promo.discountPercent));
    if (promo.expiresAt) {
      setExpiryMode("keep");
      setExpiresOnDate(toDateInputValue(promo.expiresAt));
    } else {
      setExpiryMode("never");
      setExpiresOnDate("");
    }
    setExpiresInDays("10");
    setIsActive(promo.isActive);
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const formData = new FormData();
    if (editing) {
      formData.set("id", editing.id);
      formData.set("existingExpiresAt", editing.expiresAt ?? "");
    }
    formData.set("code", code.trim().toUpperCase());
    formData.set("discountPercent", discountPercent);
    formData.set("expiryMode", expiryMode);
    formData.set("expiresInDays", expiresInDays);
    formData.set("expiresOnDate", expiresOnDate);
    if (isActive) formData.set("isActive", "on");

    const result = await saveAction(formData);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }

    resetForm();
    router.refresh();
  }

  return (
    <div className="cms-split">
      <div className="cms-table-wrap">
        <table className="cms-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Discount</th>
              <th>Expires</th>
              <th>Uses</th>
              <th>Status</th>
              <th className="cms-actions-head">Actions</th>
            </tr>
          </thead>
          <tbody>
            {promos.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  No promo codes yet. Create one on the right to offer cart-wide discounts at checkout.
                </td>
              </tr>
            ) : (
              promos.map((promo) => {
                const expiry = formatExpiry(promo.expiresAt);
                const statusTone = expiry.expired ? "off" : promo.isActive ? "live" : "off";
                const statusText = expiry.expired ? "Expired" : promo.isActive ? "Active" : "Paused";
                const isEditingRow = editing?.id === promo.id;

                return (
                  <tr key={promo.id} data-editing={isEditingRow || undefined}>
                    <td>
                      <span className="cms-promo-code">{promo.code}</span>
                    </td>
                    <td>
                      <strong>{promo.discountPercent}% OFF</strong>
                    </td>
                    <td>
                      <div>{expiry.primary}</div>
                      {expiry.secondary ? <div className="cms-muted">{expiry.secondary}</div> : null}
                    </td>
                    <td>{promo.usageCount}</td>
                    <td>
                      <button
                        type="button"
                        className="cms-pill cms-pill-btn"
                        data-tone={statusTone}
                        title={promo.isActive ? "Click to pause" : "Click to activate"}
                        onClick={async () => {
                          setError(null);
                          const res = await toggleAction(promo.id, !promo.isActive);
                          if (res.error) setError(res.error);
                          else router.refresh();
                        }}
                      >
                        {statusText}
                      </button>
                    </td>
                    <td className="cms-actions">
                      <button
                        type="button"
                        className="cms-icon-btn"
                        aria-label={`Edit ${promo.code}`}
                        title="Edit promo code"
                        onClick={() => startEdit(promo)}
                      >
                        <Icon name="pencil" />
                      </button>
                      <RowDelete
                        label={`Delete ${promo.code}`}
                        onDelete={async () => {
                          const res = await deleteAction(promo.id);
                          if (!res.error) {
                            if (editing?.id === promo.id) resetForm();
                            router.refresh();
                          }
                          return res;
                        }}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <form className="cms-card cms-form" onSubmit={handleSubmit}>
        <div className="cms-promo-form-head">
          <strong>{editing ? `Edit ${editing.code}` : "New promo code"}</strong>
          {editing ? (
            <button type="button" className="cms-btn-ghost cms-btn-sm" onClick={resetForm}>
              Cancel
            </button>
          ) : null}
        </div>

        <label className="cms-field">
          <span>Promo code</span>
          <input
            name="code"
            required
            minLength={2}
            maxLength={40}
            placeholder="e.g. STRIVE50"
            value={code}
            onChange={(event) =>
              setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
            }
          />
        </label>

        <div className="cms-field">
          <span>Discount (%)</span>
          <input
            name="discountPercent"
            type="number"
            min={1}
            max={100}
            step={1}
            required
            value={discountPercent}
            onChange={(event) => setDiscountPercent(event.target.value)}
          />
          <div className="cms-promo-chips">
            {DISCOUNT_PRESETS.map((pct) => (
              <button
                key={pct}
                type="button"
                className="cms-promo-chip"
                data-active={discountPercent === String(pct)}
                onClick={() => setDiscountPercent(String(pct))}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        <div className="cms-field">
          <span>Expiration</span>
          <div className="cms-promo-seg" role="group" aria-label="Expiration type">
            {editing?.expiresAt ? (
              <button
                type="button"
                data-active={expiryMode === "keep"}
                onClick={() => setExpiryMode("keep")}
              >
                Keep
              </button>
            ) : null}
            <button
              type="button"
              data-active={expiryMode === "days"}
              onClick={() => setExpiryMode("days")}
            >
              In days
            </button>
            <button
              type="button"
              data-active={expiryMode === "date"}
              onClick={() => setExpiryMode("date")}
            >
              Date
            </button>
            <button
              type="button"
              data-active={expiryMode === "never"}
              onClick={() => setExpiryMode("never")}
            >
              Never
            </button>
          </div>

          {expiryMode === "days" ? (
            <>
              <input
                name="expiresInDays"
                type="number"
                min={1}
                max={3650}
                step={1}
                required
                placeholder="Number of days (e.g. 10)"
                value={expiresInDays}
                onChange={(event) => setExpiresInDays(event.target.value)}
              />
              <div className="cms-promo-chips">
                {DAY_PRESETS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    className="cms-promo-chip"
                    data-active={expiresInDays === String(days)}
                    onClick={() => setExpiresInDays(String(days))}
                  >
                    {days} days
                  </button>
                ))}
              </div>
            </>
          ) : expiryMode === "date" ? (
            <input
              name="expiresOnDate"
              type="date"
              required
              value={expiresOnDate}
              onChange={(event) => setExpiresOnDate(event.target.value)}
            />
          ) : expiryMode === "keep" && editing?.expiresAt ? (
            <p className="cms-muted">
              Current expiry: {formatExpiry(editing.expiresAt).secondary} ({formatExpiry(editing.expiresAt).primary})
            </p>
          ) : (
            <p className="cms-muted">Valid until manually paused or deleted.</p>
          )}
        </div>

        <label className="cms-chip">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          Active at checkout
        </label>

        {error ? <p className="cms-error">{error}</p> : null}

        <button className="cms-btn" type="submit" disabled={busy}>
          {busy ? "Saving…" : editing ? "Save changes" : "Create promo code"}
        </button>
      </form>
    </div>
  );
}
