import { PageHeader, QueryState } from "@/components/page";
import { Badge, Button, Card, StatePanel } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { formatDate } from "@/lib/cn";
import type { ModerationReview } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Flag, ShieldAlert, X } from "lucide-react";
import { useState } from "react";

type Filter = "pending" | "flagged" | "all";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "flagged", label: "Flagged" },
  { value: "all", label: "All" },
];

const STATUS_TONE: Record<string, "success" | "destructive" | "warning" | "muted"> = {
  approved: "success",
  rejected: "destructive",
  pending: "warning",
};

export function ModerationPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>("pending");

  const reviewsQ = useQuery({
    queryKey: ["moderation", "reviews", filter],
    queryFn: () => api.moderationReviews(filter),
  });
  const statsQ = useQuery({
    queryKey: ["moderation", "stats"],
    queryFn: api.moderationStats,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["moderation"] });
  const onError = (e: unknown) =>
    toast.error(
      e instanceof ApiError ? e.message : "Action failed — check you're signed in as admin.",
    );

  const moderateMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "approved" | "rejected" }) =>
      api.moderateReview(id, status),
    onSuccess: (_d, { status }) => {
      toast.success(status === "approved" ? "Review approved." : "Review rejected.");
      invalidate();
    },
    onError,
  });

  const reviews = reviewsQ.data ?? [];
  const stats = statsQ.data;

  return (
    <div>
      <PageHeader
        title="Moderation"
        description="The review queue. Approve genuine feedback or reject spam and abuse."
        actions={
          <div className="flex gap-2">
            <Badge tone="warning">{stats?.pending ?? 0} pending</Badge>
            <Badge tone="destructive">{stats?.flagged ?? 0} flagged</Badge>
          </div>
        }
      />

      <Card className="mb-4 flex flex-wrap items-center gap-1.5 p-1.5">
        {FILTERS.map((f) => (
          <Button
            key={f.value}
            variant={filter === f.value ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </Button>
        ))}
      </Card>

      <QueryState isLoading={reviewsQ.isLoading} error={reviewsQ.error}>
        {reviews.length === 0 ? (
          <StatePanel title="Queue is clear" icon={<ShieldAlert />}>
            No reviews match the <span className="lowercase">{filter}</span> filter.
          </StatePanel>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="border-b border-border text-left text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Author</th>
                    <th className="px-4 py-3 text-center font-medium">Rating</th>
                    <th className="px-4 py-3 font-medium">Review</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Date</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((r: ModerationReview) => (
                    <tr
                      key={r.id}
                      className="border-b border-border align-top last:border-0 hover:bg-secondary/40"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium">{r.productTitle}</p>
                        <p className="font-mono text-xs text-muted-foreground">/{r.productSlug}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{r.author}</p>
                        <p className="truncate text-xs text-muted-foreground">{r.authorEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {r.rating.toFixed(1)} <span className="text-warning">★</span>
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <p className="font-medium">{r.title}</p>
                        <p className="line-clamp-2 text-xs text-muted-foreground">{r.body}</p>
                        {r.flagged && (
                          <Badge tone="destructive" className="mt-1">
                            <Flag className="size-3" /> {r.flagReason ?? "Flagged"}
                            {r.reports > 0 ? ` · ${r.reports}` : ""}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={STATUS_TONE[r.status] ?? "muted"} className="capitalize">
                          {r.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground whitespace-nowrap">
                        {formatDate(r.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-success"
                            loading={
                              moderateMut.isPending &&
                              moderateMut.variables?.id === r.id &&
                              moderateMut.variables?.status === "approved"
                            }
                            onClick={() => moderateMut.mutate({ id: r.id, status: "approved" })}
                          >
                            <Check /> Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive"
                            loading={
                              moderateMut.isPending &&
                              moderateMut.variables?.id === r.id &&
                              moderateMut.variables?.status === "rejected"
                            }
                            onClick={() => moderateMut.mutate({ id: r.id, status: "rejected" })}
                          >
                            <X /> Reject
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </QueryState>
    </div>
  );
}
