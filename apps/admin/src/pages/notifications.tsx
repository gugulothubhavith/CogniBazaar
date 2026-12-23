import { PageHeader, QueryState } from "@/components/page";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, Select, StatePanel, Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { NotificationTemplate } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Mail, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";

const CHANNELS = ["in_app", "email", "push", "sms", "whatsapp"];
const CATEGORIES = ["transactional", "promotional"];
const NOTIF_TYPES = ["system", "order", "promo", "security"];

type TemplateForm = Partial<NotificationTemplate>;
const emptyTemplate = (): TemplateForm => ({
  key: "",
  name: "",
  channel: "email",
  category: "transactional",
  subject: "",
  body: "",
  active: true,
});

export function NotificationsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const templatesQ = useQuery({
    queryKey: ["notif-templates"],
    queryFn: () => api.notificationTemplates(),
  });

  const [editing, setEditing] = useState<TemplateForm | null>(null);
  const [deleting, setDeleting] = useState<NotificationTemplate | null>(null);
  const [broadcast, setBroadcast] = useState({ title: "", body: "", channel: "in_app", type: "promo", href: "" });

  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?");
  const invalidate = () => qc.invalidateQueries({ queryKey: ["notif-templates"] });

  const saveMut = useMutation({
    mutationFn: (t: TemplateForm) =>
      t.id ? api.updateNotificationTemplate(t.id, t) : api.createNotificationTemplate(t),
    onSuccess: (_d, t) => {
      toast.success(t.id ? "Template updated." : "Template created.");
      setEditing(null);
      invalidate();
    },
    onError,
  });
  const deleteMut = useMutation({
    mutationFn: (t: NotificationTemplate) => api.deleteNotificationTemplate(t.id),
    onSuccess: () => {
      toast.success("Template removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });
  const sendMut = useMutation({
    mutationFn: () => api.sendNotification(broadcast),
    onSuccess: () => {
      toast.success("Notification sent.");
      setBroadcast({ title: "", body: "", channel: "in_app", type: "promo", href: "" });
    },
    onError,
  });

  const templates = templatesQ.data ?? [];
  const save = () => editing && saveMut.mutate(editing);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Notifications"
        description="Broadcast in-app/email/push messages and manage reusable templates."
      />

      {/* Broadcast composer */}
      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <Send className="size-4 text-primary" />
          <h2 className="font-semibold">Send a notification</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title">
            <Input
              value={broadcast.title}
              onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })}
              placeholder="Mega sale is live"
            />
          </Field>
          <Field label="Link (href)" hint="Optional">
            <Input
              value={broadcast.href}
              onChange={(e) => setBroadcast({ ...broadcast, href: e.target.value })}
              placeholder="/deals"
            />
          </Field>
        </div>
        <Field label="Message">
          <Input
            value={broadcast.body}
            onChange={(e) => setBroadcast({ ...broadcast, body: e.target.value })}
            placeholder="Up to 80% off for the next 6 hours."
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Channel">
            <Select value={broadcast.channel} onChange={(e) => setBroadcast({ ...broadcast, channel: e.target.value })}>
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Type">
            <Select value={broadcast.type} onChange={(e) => setBroadcast({ ...broadcast, type: e.target.value })}>
              {NOTIF_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end">
            <Button
              variant="aurora"
              className="w-full"
              disabled={!broadcast.title || !broadcast.body || sendMut.isPending}
              onClick={() => sendMut.mutate()}
            >
              <Send /> Broadcast to all
            </Button>
          </div>
        </div>
      </Card>

      {/* Template manager */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="size-4 text-primary" />
            <h2 className="font-semibold">Templates</h2>
          </div>
          <Button variant="secondary" onClick={() => setEditing(emptyTemplate())}>
            <Plus /> New template
          </Button>
        </div>
        <QueryState isLoading={templatesQ.isLoading} error={templatesQ.error}>
          {templates.length === 0 ? (
            <StatePanel title="No templates yet" icon={<Bell />}>
              Create transactional and promotional message templates.
            </StatePanel>
          ) : (
            <div className="space-y-2.5">
              {templates.map((t) => (
                <Card key={t.id} className="flex items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium">{t.name}</p>
                      <Badge tone="muted">{t.channel}</Badge>
                      <Badge tone={t.category === "promotional" ? "accent" : "success"}>{t.category}</Badge>
                      {!t.active && <Badge tone="muted">off</Badge>}
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      <span className="font-mono text-xs">{t.key}</span> · {t.subject}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => setEditing(t)} aria-label="Edit">
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => setDeleting(t)}
                      aria-label="Delete"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </QueryState>
      </div>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit template" : "New template"}
        description="Use {{placeholders}} for dynamic values."
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Key">
                <Input
                  value={editing.key ?? ""}
                  onChange={(e) => setEditing({ ...editing, key: e.target.value })}
                  placeholder="order_shipped"
                  className="font-mono"
                  required
                />
              </Field>
              <Field label="Name">
                <Input
                  value={editing.name ?? ""}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  required
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Channel">
                <Select
                  value={editing.channel ?? "email"}
                  onChange={(e) => setEditing({ ...editing, channel: e.target.value })}
                >
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Category">
                <Select
                  value={editing.category ?? "transactional"}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Subject">
              <Input
                value={editing.subject ?? ""}
                onChange={(e) => setEditing({ ...editing, subject: e.target.value })}
                required
              />
            </Field>
            <Field label="Body">
              <textarea
                value={editing.body ?? ""}
                onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                rows={4}
                className="w-full rounded-xl border border-border bg-background/40 px-3 py-2 text-sm outline-none focus:border-primary"
                required
              />
            </Field>
            <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
              <span className="text-sm font-medium">Active</span>
              <Switch checked={editing.active ?? true} onChange={(v) => setEditing({ ...editing, active: v })} />
            </div>
            <ConfirmBar
              onCancel={() => setEditing(null)}
              onConfirm={save}
              confirmLabel={editing.id ? "Save changes" : "Create template"}
              loading={saveMut.isPending}
            />
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete template?" description={deleting?.name}>
        <p className="text-sm text-muted-foreground">This can't be undone.</p>
        <ConfirmBar
          destructive
          confirmLabel="Delete template"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}
