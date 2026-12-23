import { ProductThumb } from "@/components/product-thumb";
import { PageHeader, QueryState } from "@/components/page";
import { ComplaintThread } from "@/components/support/complaint-thread";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Select, StatePanel } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { formatDate } from "@/lib/cn";
import type { Complaint, ComplaintPriority, ComplaintStatus } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, LifeBuoy } from "lucide-react";
import { useState } from "react";

const STATUSES: ComplaintStatus[] = ["open", "in_progress", "resolved", "closed"];
const PRIORITIES: ComplaintPriority[] = ["low", "medium", "high", "urgent"];
const priorityTone = (p: string) => (p === "urgent" || p === "high" ? "accent" : "muted");
const statusTone = (s: string) =>
  s === "resolved" || s === "closed" ? "success" : s === "in_progress" ? "accent" : "muted";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function SupportPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<"complaints" | "invoices">("complaints");
  const [statusFilter, setStatusFilter] = useState("");

  const statsQ = useQuery({ queryKey: ["complaint-stats"], queryFn: () => api.complaintStats() });
  const complaintsQ = useQuery({
    queryKey: ["complaints", statusFilter],
    queryFn: () => api.complaints(statusFilter || undefined),
    enabled: tab === "complaints",
  });
  const invoicesQ = useQuery({
    queryKey: ["invoices"],
    queryFn: () => api.invoices(),
    enabled: tab === "invoices",
  });

  const [responding, setResponding] = useState<Complaint | null>(null);
  /** Which complaint has its conversation expanded. One at a time. */
  const [openThread, setOpenThread] = useState<string | null>(null);
  const [responseText, setResponseText] = useState("");

  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?");
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["complaints"] });
    qc.invalidateQueries({ queryKey: ["complaint-stats"] });
  };

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Complaint> }) => api.updateComplaint(id, body),
    onSuccess: () => {
      invalidate();
      setResponding(null);
      setResponseText("");
    },
    onError,
  });

  const stats = statsQ.data;
  const complaints = complaintsQ.data ?? [];
  const invoices = invoicesQ.data ?? [];

  return (
    <div>
      <PageHeader
        title="Support"
        description="Customer complaints with SLA priorities, and generated tax invoices."
        actions={
          <div className="flex gap-1 rounded-xl border border-border p-1">
            <Button variant={tab === "complaints" ? "secondary" : "ghost"} size="sm" onClick={() => setTab("complaints")}>
              Complaints
            </Button>
            <Button variant={tab === "invoices" ? "secondary" : "ghost"} size="sm" onClick={() => setTab("invoices")}>
              Invoices
            </Button>
          </div>
        }
      />

      {tab === "complaints" && stats && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card className="p-4">
            <p className="text-2xl font-bold">{stats.open}</p>
            <p className="text-xs text-muted-foreground">Open</p>
          </Card>
          <Card className="p-4">
            <p className="text-2xl font-bold">{stats.inProgress}</p>
            <p className="text-xs text-muted-foreground">In progress</p>
          </Card>
          <Card className="p-4">
            <p className="text-2xl font-bold">{stats.resolved}</p>
            <p className="text-xs text-muted-foreground">Resolved</p>
          </Card>
          <Card className="p-4">
            <p className="text-2xl font-bold text-destructive">{stats.urgent}</p>
            <p className="text-xs text-muted-foreground">Urgent open</p>
          </Card>
        </div>
      )}

      {tab === "complaints" ? (
        <>
          <div className="mb-3 w-44">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace("_", " ")}
                </option>
              ))}
            </Select>
          </div>
          <QueryState isLoading={complaintsQ.isLoading} error={complaintsQ.error}>
            {complaints.length === 0 ? (
              <StatePanel title="No complaints" icon={<LifeBuoy />}>
                Nothing in the queue for this filter.
              </StatePanel>
            ) : (
              <div className="space-y-2.5">
                {complaints.map((c) => (
                  <Card key={c.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{c.subject}</p>
                          <Badge tone={priorityTone(c.priority)}>{c.priority}</Badge>
                          <Badge tone={statusTone(c.status)}>{c.status.replace("_", " ")}</Badge>
                          <Badge tone="muted">{c.category}</Badge>
                          {/* Scope is what the complaint is *about*, which is not
                              the same as who answers it: a faulty item is
                              scope=product/target=seller, a broken checkout is
                              scope=platform/target=admin. Showing it stops the two
                              being read as one. */}
                          {c.scope && c.scope !== "general" && (
                            <Badge tone={c.scope === "platform" ? "warning" : "primary"}>
                              {c.scope}
                            </Badge>
                          )}
                          {c.product && (
                            <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                              <ProductThumb
                                src={c.product.image}
                                alt={c.product.title}
                                emoji={c.product.emoji}
                                size="size-5"
                                emojiClass="text-[10px]"
                                className="rounded"
                              />
                              <span className="truncate">{c.product.title}</span>
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{c.message}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{formatDate(c.createdAt)}</p>

                        {/* The whole conversation, on demand. The "latest reply"
                            string that used to sit here overwrote itself, so an
                            operator answering could not see what the customer had
                            already been told. */}
                        <button
                          type="button"
                          onClick={() => setOpenThread(openThread === c.id ? null : c.id)}
                          className="mt-2 text-xs font-medium text-primary hover:underline"
                        >
                          {openThread === c.id ? "Hide conversation" : "View conversation"}
                        </button>
                        {openThread === c.id && (
                          <div className="mt-2">
                            <ComplaintThread complaintId={c.id} />
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col gap-2">
                        <Select
                          value={c.status}
                          onChange={(e) => updateMut.mutate({ id: c.id, body: { status: e.target.value as ComplaintStatus } })}
                          className="w-36"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.replace("_", " ")}
                            </option>
                          ))}
                        </Select>
                        <Select
                          value={c.priority}
                          onChange={(e) => updateMut.mutate({ id: c.id, body: { priority: e.target.value as ComplaintPriority } })}
                          className="w-36"
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </Select>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setResponding(c);
                            setResponseText(c.response ?? "");
                          }}
                        >
                          Reply
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </QueryState>
        </>
      ) : (
        <QueryState isLoading={invoicesQ.isLoading} error={invoicesQ.error}>
          {invoices.length === 0 ? (
            <StatePanel title="No invoices yet" icon={<FileText />}>
              Invoices are generated when a customer opens one from their order.
            </StatePanel>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead className="bg-background/60 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Invoice</th>
                    <th className="p-3">Taxable</th>
                    <th className="p-3">CGST</th>
                    <th className="p-3">SGST</th>
                    <th className="p-3">Total</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Issued</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((iv) => (
                    <tr key={iv.id} className="border-t border-border">
                      <td className="p-3 font-mono">{iv.number}</td>
                      <td className="p-3">{inr(iv.subtotal)}</td>
                      <td className="p-3">{inr(iv.cgst)}</td>
                      <td className="p-3">{inr(iv.sgst)}</td>
                      <td className="p-3 font-semibold">{inr(iv.total)}</td>
                      <td className="p-3">
                        <Badge tone={iv.status === "refunded" ? "muted" : "success"}>{iv.status}</Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">{formatDate(iv.issuedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </QueryState>
      )}

      <Modal
        open={!!responding}
        onClose={() => setResponding(null)}
        title="Reply to complaint"
        description={responding?.subject}
      >
        <Field label="Response">
          <textarea
            value={responseText}
            onChange={(e) => setResponseText(e.target.value)}
            rows={4}
            className="w-full rounded-xl border border-border bg-background/40 px-3 py-2 text-sm outline-none focus:border-primary"
            placeholder="We're sorry to hear that…"
          />
        </Field>
        <ConfirmBar
          confirmLabel="Send reply & mark in progress"
          loading={updateMut.isPending}
          onCancel={() => setResponding(null)}
          onConfirm={() =>
            responding &&
            updateMut.mutate({ id: responding.id, body: { response: responseText, status: "in_progress" } })
          }
        />
      </Modal>
    </div>
  );
}
