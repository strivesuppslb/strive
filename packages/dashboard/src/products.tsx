"use client";

import {
  formatMoney,
  slugify,
  type CatalogGroup,
  type Product,
  type StoreOptionGroup,
} from "@repo/commerce";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { RowDelete } from "./confirm";
import { Icon } from "./icons";

type ActionResult = { error: string | null };
type ProductAction = (formData: FormData) => Promise<ActionResult>;

export function ProductTable({
  products,
  currency,
  deleteAction,
}: {
  products: Product[];
  currency: string;
  deleteAction: (id: string) => Promise<ActionResult>;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return products;
    return products.filter((product) =>
      `${product.name} ${product.category} ${product.slug}`.toLowerCase().includes(needle),
    );
  }, [products, query]);

  return (
    <div className="cms-stack">
      <label className="cms-search">
        <Icon name="search" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name, category, or slug"
          aria-label="Search products"
        />
      </label>
      <div className="cms-table-wrap">
        <table className="cms-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th className="cms-actions-head">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan={6}>No products yet.</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6}>No products match that search.</td>
              </tr>
            ) : (
              filtered.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className="cms-product">
                      {product.imageUrl ? (
                        <img src={product.imageUrl} alt="" />
                      ) : (
                        <span className="cms-thumb" aria-hidden="true">
                          {product.name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <strong>{product.name}</strong>
                        <span>{product.slug}</span>
                      </div>
                    </div>
                  </td>
                  <td>{product.category}</td>
                  <td>{formatMoney(product.priceCents, currency)}</td>
                  <td data-empty={product.stock === 0 ? "true" : undefined}>{product.stock}</td>
                  <td>
                    <span className="cms-pill" data-tone={product.isActive ? "live" : "hidden"}>
                      {product.isActive ? "Live" : "Hidden"}
                    </span>
                  </td>
                  <td className="cms-actions">
                    <a
                      className="cms-icon-btn"
                      href={`/dashboard/products/${product.id}`}
                      aria-label={`Edit ${product.name}`}
                      title="Edit"
                    >
                      <Icon name="pencil" />
                    </a>
                    <RowDelete
                      label={`Delete ${product.name}`}
                      onDelete={() => deleteAction(product.id)}
                    />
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

export function ProductForm({
  product,
  groups = [],
  optionGroups = [],
  action,
  redirectTo,
}: {
  product?: Product | null;
  groups?: CatalogGroup[];
  optionGroups?: StoreOptionGroup[];
  action: ProductAction;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [selectedTerms, setSelectedTerms] = useState<string[]>(product?.selectedTermIds ?? []);
  const [selectedOptions, setSelectedOptions] = useState<string[]>(product?.selectedOptionIds ?? []);

  function toggle(list: string[], id: string, setList: (next: string[]) => void) {
    setList(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  return (
    <form
      className="cms-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const result = await action(new FormData(event.currentTarget));
        setPending(false);
        if (result?.error) {
          setError(result.error);
          return;
        }
        if (redirectTo) router.push(redirectTo);
        else router.refresh();
      }}
    >
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <section className="cms-section">
        <header>
          <h2>Details</h2>
        </header>
        <div className="cms-grid-2">
          <label className="cms-field">
            <span>Name</span>
            <input
              name="name"
              required
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (!slugTouched) setSlug(slugify(event.target.value));
              }}
            />
          </label>
          <label className="cms-field">
            <span>Slug</span>
            <input
              name="slug"
              required
              value={slug}
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(slugify(event.target.value));
              }}
            />
          </label>
        </div>
        <label className="cms-field">
          <span>Description</span>
          <textarea name="description" required defaultValue={product?.description ?? ""} />
        </label>
        <div className="cms-grid-2">
          <label className="cms-field">
            <span>Price (USD)</span>
            <input
              name="price"
              required
              inputMode="decimal"
              defaultValue={product ? (product.priceCents / 100).toFixed(2) : ""}
            />
          </label>
          <label className="cms-field">
            <span>Stock</span>
            <input name="stock" required type="number" min={0} defaultValue={product?.stock ?? 0} />
          </label>
        </div>
        <label className="cms-field">
          <span>Image</span>
          {product?.imageUrl ? <img className="cms-preview" src={product.imageUrl} alt="" /> : null}
          <input type="file" name="image" accept="image/*" />
          <input name="imageUrl" defaultValue={product?.imageUrl ?? ""} placeholder="or paste an image URL" />
        </label>
        <p className="cms-muted">Upload a photo or paste a URL. Uploads are stored as WebP.</p>
      </section>
      <section className="cms-section">
        <header>
          <h2>Lists</h2>
          <p>Pick every item that describes this product. They become filters and menus.</p>
        </header>
        {groups.length === 0 ? (
          <p className="cms-empty">
            No lists yet. <a href="/dashboard/catalog">Add them in Catalog</a>.
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.id} className="cms-options">
              <h3>
                {group.name}
                <span>{group.terms.filter((term) => selectedTerms.includes(term.id)).length} selected</span>
              </h3>
              {group.terms.length === 0 ? (
                <p className="cms-empty">This list is empty. Add items in Catalog.</p>
              ) : (
                <div className="cms-chips">
                  {group.terms.map((term) => (
                    <label key={term.id} className="cms-chip">
                      <input
                        type="checkbox"
                        name="term"
                        value={term.id}
                        checked={selectedTerms.includes(term.id)}
                        onChange={() => toggle(selectedTerms, term.id, setSelectedTerms)}
                      />
                      {term.name}
                    </label>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </section>
      <section className="cms-section">
        <header>
          <h2>Options</h2>
          <p>Turn on the choices shoppers can pick. Leave the price blank to use the product price.</p>
        </header>
        {optionGroups.length === 0 ? (
          <p className="cms-empty">
            No options yet. <a href="/dashboard/catalog">Add them in Catalog</a>.
          </p>
        ) : (
          optionGroups.map((group) => (
            <div key={group.id} className="cms-option-block">
              <h3>
                {group.name}
                <span>{group.values.filter((value) => selectedOptions.includes(value.id)).length} on</span>
              </h3>
              {group.values.length === 0 ? (
                <p className="cms-empty">This option has no values. Add them in Catalog.</p>
              ) : (
                <div className="cms-option-rows">
                  {group.values.map((value) => {
                    const saved = product?.optionPrices?.find((item) => item.valueId === value.id)?.priceCents;
                    const on = selectedOptions.includes(value.id);
                    return (
                      <div key={value.id} className="cms-option-price" data-on={on ? "true" : "false"}>
                        <label className="cms-check">
                          <input
                            type="checkbox"
                            name="optionValue"
                            value={value.id}
                            checked={on}
                            onChange={() => toggle(selectedOptions, value.id, setSelectedOptions)}
                          />
                          {value.name}
                        </label>
                        <label className="cms-price">
                          <span>$</span>
                          <input
                            name={`optionPrice:${value.id}`}
                            inputMode="decimal"
                            placeholder="Same"
                            aria-label={`Price for ${value.name}`}
                            defaultValue={saved != null ? (saved / 100).toFixed(2) : ""}
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))
        )}
      </section>
      <section className="cms-section">
        <header>
          <h2>Visibility</h2>
        </header>
        <div className="cms-visibility">
          <label className="cms-check">
            <input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} />
            Featured on the home page
          </label>
          <label className="cms-check">
            <input type="checkbox" name="isActive" defaultChecked={product?.isActive ?? true} />
            Live on the store
          </label>
        </div>
      </section>
      {error ? <p className="cms-error">{error}</p> : null}
      <div className="cms-actions" style={{ justifyContent: "flex-start" }}>
        <button className="cms-btn" type="submit" disabled={pending}>
          <Icon name="check" />
          {pending ? "Saving" : "Save product"}
        </button>
      </div>
    </form>
  );
}

export function DeleteProductButton({
  action,
}: {
  action: () => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <div>
      <button
        className="cms-btn-danger"
        type="button"
        disabled={pending}
        onClick={async () => {
          if (!window.confirm("Delete this product?")) return;
          setPending(true);
          const result = await action();
          setPending(false);
          if (result?.error) {
            setError(result.error);
            return;
          }
          router.push("/dashboard/products");
          router.refresh();
        }}
      >
        <Icon name="trash" />
        {pending ? "Deleting" : "Delete product"}
      </button>
      {error ? <p className="cms-error">{error}</p> : null}
    </div>
  );
}
