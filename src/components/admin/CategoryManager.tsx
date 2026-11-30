"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Cat = { id: string; key: string; label: string; packages: number };

function message(data: { error?: unknown }, fallback: string): string {
  const flat = (data.error as { fieldErrors?: Record<string, string[]> } | undefined)?.fieldErrors;
  const first = flat && Object.values(flat).flat()[0];
  return first ?? (typeof data.error === "string" ? data.error : fallback);
}

export default function CategoryManager({ categories }: { categories: Cat[] }) {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(url: string, method: string, body?: unknown): Promise<boolean> {
    setBusy(true);
    setError(null);
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    setBusy(false);
    if (!res) {
      setError("Couldn't reach the server. Please try again.");
      return false;
    }
    if (!res.ok) {
      setError(message(await res.json().catch(() => ({})), "That didn't work."));
      return false;
    }
    router.refresh();
    return true;
  }

  return (
    <div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await call("/api/admin/categories", "POST", { label })) setLabel("");
        }}
        className="mb-6 flex gap-2"
      >
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="New category, e.g. Pilgrimage" aria-label="New category name" maxLength={40} className="input flex-1" />
        <button type="submit" disabled={busy || label.trim().length < 2} className="btn-primary">
          Add category
        </button>
      </form>

      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
        {categories.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            {editing === c.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await call(`/api/admin/categories/${c.id}`, "PATCH", { label: draft })) setEditing(null);
                }}
              >
                <input value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={`New name for ${c.label}`} maxLength={40} autoFocus className="input flex-1" />
                <button type="submit" disabled={busy} className="btn-primary">Save</button>
                <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
              </form>
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-stone-900">{c.label}</p>
                  <p className="text-xs text-stone-500">
                    {c.packages} {c.packages === 1 ? "package" : "packages"} · link code <span className="font-mono">{c.key}</span>
                  </p>
                </div>
                <button type="button" onClick={() => { setEditing(c.id); setDraft(c.label); setError(null); }} className="text-sm font-semibold text-brand-800 hover:underline">
                  Rename
                </button>
                <button
                  type="button"
                  disabled={busy || c.packages > 0 || categories.length <= 1}
                  title={c.packages > 0 ? "Move its packages to another category first" : undefined}
                  onClick={() => {
                    if (confirm(`Remove the category “${c.label}”?`)) void call(`/api/admin/categories/${c.id}`, "DELETE");
                  }}
                  className="text-sm font-semibold text-red-700 hover:underline disabled:cursor-not-allowed disabled:text-stone-300 disabled:no-underline"
                >
                  Remove
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
