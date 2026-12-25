"use client";

import {
  ORDER_STATUSES,
  formatMoney,
  formatOrderDate,
  formatOrderTime,
  paymentLabel,
  statusLabel,
  type OrderStatus,
  type Profile,
  type StoreOrder,
} from "@repo/commerce";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RowDelete } from "./confirm";

type ActionResult = { error: string | null };

export function UserManager({
  users,
  currentUserId,
  lastOrderByEmail = {},
  renameAction,
  roleAction,
  deleteAction,
  createAction,
  canManageAccounts,
}: {
  users: Profile[];
  currentUserId: string;
  lastOrderByEmail?: Record<string, string>;
  renameAction: (userId: string, fullName: string) => Promise<ActionResult>;
  roleAction: (userId: string, role: "customer" | "admin") => Promise<ActionResult>;
  deleteAction: (userId: string) => Promise<ActionResult>;
  createAction: (formData: FormData) => Promise<ActionResult>;
  canManageAccounts: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function run(task: Promise<ActionResult>) {
    const result = await task;
    setError(result?.error ?? null);
    if (!result?.error) router.refresh();
    return result;
  }

  return (
    <div className="cms-split">
      <div className="cms-table-wrap">
        <table className="cms-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Last order</th>
              <th>Role</th>
              <th className="cms-actions-head">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={5}>No customers yet. They show up after signup once they belong to this store.</td>
              </tr>
            ) : (
              users.map((user) => (
                <UserRow
                  key={user.id}
                  user={user}
                  lastOrderAt={lastOrderByEmail[user.email.toLowerCase()] ?? null}
                  isSelf={user.id === currentUserId}
                  onError={setError}
                  run={run}
                  renameAction={renameAction}
                  roleAction={roleAction}
                  deleteAction={deleteAction}
                  canManageAccounts={canManageAccounts}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
      <form
        className="cms-card cms-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setError(null);
          const form = event.currentTarget;
          const result = await run(createAction(new FormData(form)));
          if (!result?.error) form.reset();
        }}
      >
        <strong>New account</strong>
        <p className="cms-muted">Name, email, and password. They can sign in at checkout.</p>
        <label className="cms-field">
          <span>Name</span>
          <input name="fullName" required minLength={2} />
        </label>
        <label className="cms-field">
          <span>Email</span>
          <input name="email" type="email" required />
        </label>
        <label className="cms-field">
          <span>Password</span>
          <input name="password" type="password" required minLength={8} />
        </label>
        {!canManageAccounts ? (
          <p className="cms-error">Add SUPABASE_SERVICE_ROLE_KEY on the server to create or delete accounts.</p>
        ) : null}
        {error ? <p className="cms-error">{error}</p> : null}
        <button className="cms-btn" type="submit" disabled={!canManageAccounts}>
          Create user
        </button>
      </form>
    </div>
  );
}

function UserRow({
  user,
  lastOrderAt,
  isSelf,
  onError,
  run,
  renameAction,
  roleAction,
  deleteAction,
  canManageAccounts,
}: {
  user: Profile;
  lastOrderAt: string | null;
  isSelf: boolean;
  onError: (message: string | null) => void;
  run: (task: Promise<ActionResult>) => Promise<ActionResult>;
  renameAction: (userId: string, fullName: string) => Promise<ActionResult>;
  roleAction: (userId: string, role: "customer" | "admin") => Promise<ActionResult>;
  deleteAction: (userId: string) => Promise<ActionResult>;
  canManageAccounts: boolean;
}) {
  const [name, setName] = useState(user.fullName);

  return (
    <tr>
      <td>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={async () => {
            if (name.trim() === user.fullName) return;
            const result = await run(renameAction(user.id, name));
            onError(result?.error ?? null);
          }}
        />
      </td>
      <td>{user.email}</td>
      <td className="cms-date-cell">
        {lastOrderAt ? (
          <time dateTime={lastOrderAt}>
            <div>{formatOrderDate(lastOrderAt)}</div>
            <div className="cms-muted">{formatOrderTime(lastOrderAt)}</div>
          </time>
        ) : (
          <span className="cms-muted">—</span>
        )}
      </td>
      <td>
        <select
          value={user.role}
          disabled={isSelf}
          onChange={async (event) => {
            const result = await run(roleAction(user.id, event.target.value as "customer" | "admin"));
            onError(result?.error ?? null);
          }}
        >
          <option value="customer">Customer</option>
          <option value="admin">Admin</option>
        </select>
      </td>
      <td className="cms-actions">
        {isSelf ? (
          <span className="cms-pill" data-tone="live">
            You
          </span>
        ) : (
          <RowDelete
            label={`Delete ${user.email}`}
            onDelete={async () => {
              if (!canManageAccounts) return { error: "Add the service role key to manage accounts." };
              return run(deleteAction(user.id));
            }}
          />
        )}
      </td>
    </tr>
  );
}

export function OrderTable({
  orders,
  currency,
  updateStatus,
}: {
  orders: StoreOrder[];
  currency: string;
  updateStatus: (orderId: string, status: OrderStatus) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      {error ? <p className="cms-error">{error}</p> : null}
      <div className="cms-table-wrap">
        <table className="cms-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Delivery</th>
              <th>Payment</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={7}>No orders yet.</td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <div>
                      <strong>#{order.id.slice(0, 8).toUpperCase()}</strong>
                    </div>
                    <div className="cms-muted">
                      {order.items.map((item) => `${item.quantity}× ${item.productName}`).join(", ")}
                    </div>
                  </td>
                  <td className="cms-date-cell">
                    <time dateTime={order.createdAt}>
                      <div>{formatOrderDate(order.createdAt)}</div>
                      <div className="cms-muted">{formatOrderTime(order.createdAt)}</div>
                    </time>
                  </td>
                  <td>
                    <div>
                      {order.customerName}
                      {order.isGuest ? (
                        <>
                          {" "}
                          <span className="cms-pill">Guest</span>
                        </>
                      ) : null}
                    </div>
                    {order.email ? <div className="cms-muted">{order.email}</div> : null}
                    <div className="cms-muted">{order.phone}</div>
                  </td>
                  <td>
                    <div>{order.city}</div>
                    <div className="cms-muted">{order.address}</div>
                    {order.notes ? <div className="cms-muted">{order.notes}</div> : null}
                  </td>
                  <td>{paymentLabel(order.paymentMethod)}</td>
                  <td>
                    <div>{formatMoney(order.totalCents, currency)}</div>
                    {order.promoCode && (order.discountCents ?? 0) > 0 ? (
                      <div className="cms-muted">
                        {order.promoCode} (-{order.promoDiscountPercent}% · -{formatMoney(order.discountCents ?? 0, currency)})
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <select
                      className="cms-status"
                      data-status={order.status}
                      value={order.status}
                      onChange={async (event) => {
                        const result = await updateStatus(
                          order.id,
                          event.target.value as OrderStatus,
                        );
                        setError(result?.error ?? null);
                        if (!result?.error) router.refresh();
                      }}
                    >
                      {ORDER_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {statusLabel(status)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function BrandSettingsForm({
  tagline,
  transferInstructions,
  action,
}: {
  tagline: string;
  transferInstructions: string;
  action: (formData: FormData) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <form
      className="cms-card cms-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaved(false);
        const result = await action(new FormData(event.currentTarget));
        setError(result?.error ?? null);
        setSaved(!result?.error);
        if (!result?.error) router.refresh();
      }}
    >
      <strong>Store note</strong>
      <label className="cms-field">
        <span>Tagline</span>
        <input name="tagline" defaultValue={tagline} required maxLength={120} />
      </label>
      <label className="cms-field">
        <span>Wish transfer instructions</span>
        <textarea name="transferInstructions" defaultValue={transferInstructions} required maxLength={800} />
      </label>
      {error ? <p className="cms-error">{error}</p> : null}
      {saved ? <p className="cms-muted">Saved.</p> : null}
      <button className="cms-btn" type="submit">
        Save
      </button>
    </form>
  );
}
