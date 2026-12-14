"use client";

import type { CatalogGroup, StoreOptionGroup } from "@repo/commerce";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { RowDelete } from "./confirm";
import { Icon } from "./icons";

type Result = { error: string | null };

export function CatalogManager({
  groups,
  options,
  createGroup,
  deleteGroup,
  createTerm,
  deleteTerm,
  setFeatured,
  setImage,
  createOption,
  deleteOption,
  createValue,
  deleteValue,
}: {
  groups: CatalogGroup[];
  options: StoreOptionGroup[];
  createGroup: (name: string) => Promise<Result>;
  deleteGroup: (id: string) => Promise<Result>;
  createTerm: (formData: FormData) => Promise<Result>;
  deleteTerm: (id: string) => Promise<Result>;
  setFeatured: (id: string, featured: boolean) => Promise<Result>;
  setImage: (formData: FormData) => Promise<Result>;
  createOption: (name: string) => Promise<Result>;
  deleteOption: (id: string) => Promise<Result>;
  createValue: (groupId: string, name: string) => Promise<Result>;
  deleteValue: (id: string) => Promise<Result>;
}) {
  return (
    <div className="cms-catalog">
      <Lists
        groups={groups}
        createGroup={createGroup}
        deleteGroup={deleteGroup}
        createTerm={createTerm}
        deleteTerm={deleteTerm}
        setFeatured={setFeatured}
        setImage={setImage}
      />
      <Options
        groups={options}
        createOption={createOption}
        deleteOption={deleteOption}
        createValue={createValue}
        deleteValue={deleteValue}
      />
    </div>
  );
}

function Lists({
  groups,
  createGroup,
  deleteGroup,
  createTerm,
  deleteTerm,
  setFeatured,
  setImage,
}: {
  groups: CatalogGroup[];
  createGroup: (name: string) => Promise<Result>;
  deleteGroup: (id: string) => Promise<Result>;
  createTerm: (formData: FormData) => Promise<Result>;
  deleteTerm: (id: string) => Promise<Result>;
  setFeatured: (id: string, featured: boolean) => Promise<Result>;
  setImage: (formData: FormData) => Promise<Result>;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function addGroup(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createGroup(name);
      if (result.error) setError(result.error);
      else {
        setName("");
        router.refresh();
      }
    });
  }

  return (
    <section className="cms-panel">
      <header className="cms-panel-head">
        <h2>Lists</h2>
        <p>Menus and shop filters. A list is the heading, and the items under it are what shoppers can pick.</p>
      </header>
      <form className="cms-add-row" onSubmit={addGroup}>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Category, Brand, Sport…"
          aria-label="New list name"
          required
        />
        <button className="cms-btn" type="submit" disabled={pending}>
          <Icon name="plus" />
          {pending ? "Adding" : "Add list"}
        </button>
      </form>
      {error ? <p className="cms-error">{error}</p> : null}
      {groups.length === 0 ? (
        <p className="cms-empty">No lists yet. Start with something shoppers filter by, such as Brand or Sport.</p>
      ) : (
        <div className="cms-stack">
          {groups.map((group) => (
            <TermList
              key={group.id}
              group={group}
              createTerm={createTerm}
              deleteTerm={deleteTerm}
              deleteGroup={deleteGroup}
              setFeatured={setFeatured}
              setImage={setImage}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function TermList({
  group,
  createTerm,
  deleteTerm,
  deleteGroup,
  setFeatured,
  setImage,
}: {
  group: CatalogGroup;
  createTerm: (formData: FormData) => Promise<Result>;
  deleteTerm: (id: string) => Promise<Result>;
  deleteGroup: (id: string) => Promise<Result>;
  setFeatured: (id: string, featured: boolean) => Promise<Result>;
  setImage: (formData: FormData) => Promise<Result>;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const count = group.terms.length;

  function addTerm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    data.set("groupId", group.id);
    setError(null);
    startTransition(async () => {
      const result = await createTerm(data);
      if (result.error) setError(result.error);
      else {
        form.reset();
        setName("");
        router.refresh();
      }
    });
  }

  return (
    <article className="cms-group">
      <header className="cms-group-head">
        <div>
          <strong>{group.name}</strong>
          <span className="cms-count">
            {count === 0 ? "No items" : `${count} item${count === 1 ? "" : "s"}`}
          </span>
        </div>
        <RowDelete label={`Delete ${group.name}`} onDelete={() => deleteGroup(group.id)} />
      </header>
      {count === 0 ? <p className="cms-empty">Add the first item below.</p> : null}
      <ul className="cms-choice-list">
        {group.terms.map((term) => (
          <li key={term.id} className="cms-choice-block">
            <div className="cms-choice">
              {term.imageUrl ? (
                <img className="cms-thumb" src={term.imageUrl} alt="" />
              ) : (
                <span className="cms-thumb" />
              )}
              <span className="cms-choice-name">{term.name}</span>
              <label className="cms-flag" data-on={term.featured ? "true" : "false"}>
                <input
                  type="checkbox"
                  checked={term.featured}
                  onChange={(event) =>
                    startTransition(async () => {
                      const result = await setFeatured(term.id, event.target.checked);
                      setError(result.error);
                      if (!result.error) router.refresh();
                    })
                  }
                />
                <Icon name="star" />
                {term.featured ? "On home" : "Home"}
              </label>
              <RowDelete label={`Remove ${term.name}`} onDelete={() => deleteTerm(term.id)} />
            </div>
            <form
              className="cms-image-row"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                data.set("id", term.id);
                setError(null);
                startTransition(async () => {
                  const result = await setImage(data);
                  setError(result.error);
                  if (!result.error) router.refresh();
                });
              }}
            >
              <input type="file" name="image" accept="image/*" aria-label={`Upload image for ${term.name}`} />
              <input
                name="imageUrl"
                defaultValue={term.imageUrl ?? ""}
                placeholder="or image URL"
                aria-label={`Image URL for ${term.name}`}
              />
              <button className="cms-btn-ghost" type="submit" disabled={pending}>
                Save image
              </button>
            </form>
          </li>
        ))}
      </ul>
      <form className="cms-add-row" onSubmit={addTerm}>
        <input
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={`Add to ${group.name}`}
          aria-label={`Add item to ${group.name}`}
          required
        />
        <input type="file" name="image" accept="image/*" aria-label={`Image for the new ${group.name} item`} />
        <input name="imageUrl" placeholder="or image URL" aria-label="Image URL" />
        <button className="cms-btn-ghost" type="submit" disabled={pending}>
          <Icon name="plus" />
          {pending ? "Adding" : "Add"}
        </button>
      </form>
      {error ? <p className="cms-error">{error}</p> : null}
    </article>
  );
}

function Options({
  groups,
  createOption,
  deleteOption,
  createValue,
  deleteValue,
}: {
  groups: StoreOptionGroup[];
  createOption: (name: string) => Promise<Result>;
  deleteOption: (id: string) => Promise<Result>;
  createValue: (groupId: string, name: string) => Promise<Result>;
  deleteValue: (id: string) => Promise<Result>;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function addGroup(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createOption(name);
      if (result.error) setError(result.error);
      else {
        setName("");
        router.refresh();
      }
    });
  }

  return (
    <section className="cms-panel">
      <header className="cms-panel-head">
        <h2>Product options</h2>
        <p>Choices on the product page, such as flavor, size, or weight. Prices are set when you edit a product.</p>
      </header>
      <form className="cms-add-row" onSubmit={addGroup}>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Flavor, Size, Weight…"
          aria-label="New option name"
          required
        />
        <button className="cms-btn" type="submit" disabled={pending}>
          <Icon name="plus" />
          {pending ? "Adding" : "Add option"}
        </button>
      </form>
      {error ? <p className="cms-error">{error}</p> : null}
      {groups.length === 0 ? (
        <p className="cms-empty">No options yet. Add a choice shoppers make before they buy, such as Size.</p>
      ) : (
        <div className="cms-stack">
          {groups.map((group) => (
            <OptionGroup
              key={group.id}
              group={group}
              createValue={createValue}
              deleteOption={deleteOption}
              deleteValue={deleteValue}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function OptionGroup({
  group,
  createValue,
  deleteOption,
  deleteValue,
}: {
  group: StoreOptionGroup;
  createValue: (groupId: string, name: string) => Promise<Result>;
  deleteOption: (id: string) => Promise<Result>;
  deleteValue: (id: string) => Promise<Result>;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const count = group.values.length;

  function addValue(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createValue(group.id, name);
      if (result.error) setError(result.error);
      else {
        setName("");
        router.refresh();
      }
    });
  }

  return (
    <article className="cms-group">
      <header className="cms-group-head">
        <div>
          <strong>{group.name}</strong>
          <span className="cms-count">
            {count === 0 ? "No values" : `${count} value${count === 1 ? "" : "s"}`}
          </span>
        </div>
        <RowDelete label={`Delete ${group.name}`} onDelete={() => deleteOption(group.id)} />
      </header>
      {count === 0 ? <p className="cms-empty">Add the first value below.</p> : null}
      <ul className="cms-choice-list">
        {group.values.map((value) => (
          <li key={value.id} className="cms-choice">
            <span className="cms-choice-name">{value.name}</span>
            <RowDelete label={`Remove ${value.name}`} onDelete={() => deleteValue(value.id)} />
          </li>
        ))}
      </ul>
      <form className="cms-add-row" onSubmit={addValue}>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={`Add a ${group.name.toLowerCase()}`}
          aria-label={`Add value to ${group.name}`}
          required
        />
        <button className="cms-btn-ghost" type="submit" disabled={pending}>
          <Icon name="plus" />
          {pending ? "Adding" : "Add"}
        </button>
      </form>
      {error ? <p className="cms-error">{error}</p> : null}
    </article>
  );
}
