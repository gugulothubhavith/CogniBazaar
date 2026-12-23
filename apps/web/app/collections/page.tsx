"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderHeart, Link2, Lock, Plus, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { getToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { API } from "@/lib/api-base";

type Collection = {
  id: string;
  name: string;
  slug: string;
  isPublic: boolean;
  productIds: string[];
  itemCount: number;
  createdAt: string;
};

function authHeaders(json = false): HeadersInit {
  const token = getToken();
  return {
    ...(json ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchCollections(): Promise<Collection[]> {
  const res = await fetch(`${API}/api/social/collections`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to load collections");
  return (await res.json()) as Collection[];
}

export default function CollectionsPage() {
  const { isAuthed, ready } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState("");

  const { data: collections = [], isLoading } = useQuery({
    queryKey: ["my-collections"],
    queryFn: fetchCollections,
    enabled: isAuthed,
  });

  const create = useMutation({
    mutationFn: async (collectionName: string) => {
      const res = await fetch(`${API}/api/social/collections`, {
        method: "POST",
        headers: authHeaders(true),
        body: JSON.stringify({ name: collectionName }),
      });
      if (!res.ok) throw new Error("Failed to create");
      return (await res.json()) as Collection;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-collections"] });
      setName("");
      toast.success("Collection created");
    },
    onError: () => toast.error("Couldn't create collection"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${API}/api/social/collections/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-collections"] });
      toast.success("Collection deleted");
    },
    onError: () => toast.error("Couldn't delete collection"),
  });

  function copyShareLink(slug: string) {
    const url = `${typeof window !== "undefined" ? window.location.origin : ""}/collections/${slug}`;
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success("Share link copied", { description: url }))
      .catch(() => toast.error("Couldn't copy link"));
  }

  return (
    <div className="relative">
      <div className="absolute inset-0 -z-10 bg-aurora opacity-[0.07]" />
      <div className="container max-w-4xl py-12">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
            <FolderHeart className="size-6" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              My Collections
            </h1>
            <p className="mt-1 text-muted-foreground">
              Curate shareable product lists and send them to anyone.
            </p>
          </div>
        </div>

        {ready && !isAuthed ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/40 p-10 text-center">
            <Lock className="mx-auto size-7 text-muted-foreground" />
            <h2 className="mt-3 font-display text-xl font-bold">
              Sign in to build collections
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-muted-foreground">
              Save and share your favourite products in curated, shareable lists.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <>
            {/* New collection form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = name.trim();
                if (!trimmed) {
                  toast.error("Give your collection a name");
                  return;
                }
                create.mutate(trimmed);
              }}
              className="mb-8 flex flex-col gap-3 rounded-2xl border border-border bg-card/40 p-4 sm:flex-row sm:items-center"
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="New collection name…"
                className="flex-1 rounded-xl border border-border bg-background/60 px-4 py-2.5 text-sm outline-none transition focus:border-primary/60"
              />
              <button
                type="submit"
                disabled={create.isPending}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
              >
                <Plus className="size-4" /> New collection
              </button>
            </form>

            {isLoading ? (
              <div className="grid place-items-center rounded-2xl border border-dashed border-border py-16 text-muted-foreground">
                Loading…
              </div>
            ) : collections.length === 0 ? (
              <div className="grid place-items-center rounded-2xl border border-dashed border-border py-16 text-center text-muted-foreground">
                <FolderHeart className="mb-2 size-7" />
                No collections yet — create your first one above.
              </div>
            ) : (
              <ul className="grid gap-3">
                {collections.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center gap-4 rounded-2xl border border-border bg-card/40 p-4 transition hover:border-primary/40"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary/60 font-display text-lg font-bold text-primary">
                      {c.name[0]?.toUpperCase() ?? "C"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/collections/${c.slug}`}
                        className="block truncate font-semibold hover:text-primary"
                      >
                        {c.name}
                      </Link>
                      <p className="flex items-center gap-2 truncate text-xs text-muted-foreground">
                        <span>
                          {c.itemCount} {c.itemCount === 1 ? "item" : "items"}
                        </span>
                        <span>·</span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1",
                            c.isPublic ? "text-success" : "",
                          )}
                        >
                          {c.isPublic ? (
                            <>
                              <Link2 className="size-3" /> Public
                            </>
                          ) : (
                            <>
                              <Lock className="size-3" /> Private
                            </>
                          )}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyShareLink(c.slug)}
                      title="Copy share link"
                      className="grid size-9 place-items-center rounded-lg border border-border bg-background/50 text-muted-foreground transition hover:border-primary/50 hover:text-primary"
                    >
                      <Share2 className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove.mutate(c.id)}
                      disabled={remove.isPending}
                      title="Delete collection"
                      className="grid size-9 place-items-center rounded-lg border border-border bg-background/50 text-muted-foreground transition hover:border-destructive/50 hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
