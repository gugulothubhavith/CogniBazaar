"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { getToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { API } from "@/lib/api-base";

type FollowButtonProps = {
  kind: string;
  targetId: string;
  targetName?: string;
};

async function fetchCheck(kind: string, targetId: string): Promise<boolean> {
  const token = getToken();
  if (!token) return false;
  const res = await fetch(
    `${API}/api/social/follows/check?kind=${encodeURIComponent(kind)}&targetId=${encodeURIComponent(targetId)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) return false;
  const data = (await res.json()) as { following: boolean };
  return !!data.following;
}

export function FollowButton({ kind, targetId, targetName }: FollowButtonProps) {
  const { isAuthed } = useAuth();
  const qc = useQueryClient();
  const queryKey = ["follow-check", kind, targetId];

  const { data: following = false } = useQuery({
    queryKey,
    queryFn: () => fetchCheck(kind, targetId),
    enabled: isAuthed,
  });

  const toggle = useMutation({
    mutationFn: async () => {
      const token = getToken();
      const res = await fetch(`${API}/api/social/follow`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ kind, targetId, targetName }),
      });
      if (!res.ok) throw new Error("Request failed");
      return (await res.json()) as { following: boolean };
    },
    onSuccess: (data) => {
      qc.setQueryData(queryKey, data.following);
      qc.invalidateQueries({ queryKey: ["my-follows"] });
      toast.success(
        data.following
          ? `Following ${targetName ?? "this"}`
          : `Unfollowed ${targetName ?? "this"}`,
      );
    },
    onError: () => toast.error("Couldn't update follow. Try again."),
  });

  if (!isAuthed) {
    return (
      <button
        type="button"
        disabled
        title="Sign in to follow"
        className="inline-flex items-center gap-2 rounded-xl border border-border bg-card/40 px-4 py-2 text-sm font-semibold text-muted-foreground opacity-70"
      >
        <UserPlus className="size-4" /> Sign in to follow
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggle.mutate()}
      disabled={toggle.isPending}
      className={cn(
        "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition",
        following
          ? "border-primary/50 bg-primary/10 text-primary"
          : "border-border bg-card/40 hover:border-primary/50 hover:text-primary",
      )}
    >
      {following ? (
        <Heart className="size-4 fill-primary text-primary" />
      ) : (
        <UserPlus className="size-4" />
      )}
      {following ? "Following" : "Follow"}
    </button>
  );
}
