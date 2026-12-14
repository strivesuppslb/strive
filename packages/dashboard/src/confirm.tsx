"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./icons";

type ActionResult = { error: string | null };

export function RowDelete({
  label,
  onDelete,
}: {
  label: string;
  onDelete: () => Promise<ActionResult | void>;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!confirming) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setConfirming(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirming]);

  if (confirming) {
    return (
      <span className="cms-confirm">
        <span>Delete?</span>
        <button
          className="cms-icon-btn"
          type="button"
          aria-label="Cancel delete"
          disabled={pending}
          onClick={() => setConfirming(false)}
        >
          <Icon name="x" />
        </button>
        <button
          className="cms-icon-btn danger"
          type="button"
          aria-label={label}
          disabled={pending}
          onClick={async () => {
            setPending(true);
            setError(null);
            const result = await onDelete();
            setPending(false);
            if (result?.error) {
              setError(result.error);
              setConfirming(false);
              return;
            }
            router.refresh();
          }}
        >
          <Icon name="check" />
        </button>
        {error ? <span className="cms-error">{error}</span> : null}
      </span>
    );
  }

  return (
    <span className="cms-confirm">
      <button
        className="cms-icon-btn danger"
        type="button"
        aria-label={label}
        title={label}
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
      >
        <Icon name="trash" />
      </button>
      {error ? <span className="cms-error">{error}</span> : null}
    </span>
  );
}
