import { PageHeader, QueryState } from "@/components/page";
import { Badge, Button, Card, Field, Input, Select, StatePanel } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { PermissionDef, ProvisionedStaff, StaffMember, StaffRole } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, ShieldCheck, UserPlus, Users } from "lucide-react";
import { useMemo, useState } from "react";

type BadgeTone = "default" | "primary" | "accent" | "success" | "warning" | "destructive" | "muted";

/**
 * One-time secret display.
 *
 * The temporary password exists in plaintext exactly once, in the provisioning
 * response — it is hashed on write and cannot be looked up later. So it is
 * shown deliberately and loudly, with the fact that it is unrecoverable stated
 * next to it, rather than tucked into a toast that can be missed.
 */
function TemporaryPassword({ result, onDone }: { result: ProvisionedStaff; onDone: () => void }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  return (
    <Card className="border-accent/40 bg-accent/5 p-5">
      <div className="flex items-start gap-3">
        <KeyRound className="mt-0.5 size-5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {result.employeeId} provisioned — {result.role.name}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">{result.email}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="select-all rounded-lg bg-background px-3 py-2 font-mono text-sm tracking-wide">
              {result.temporaryPassword}
            </code>
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(result.temporaryPassword);
                  setCopied(true);
                  toast.success("Copied. Share it over a secure channel.");
                } catch {
                  // Clipboard needs a secure context and permission; the code
                  // above is select-all so it can still be copied by hand.
                  toast.error("Couldn't copy — select the password and copy it manually.");
                }
              }}
            >
              <Copy className="size-4" /> {copied ? "Copied" : "Copy"}
            </Button>
          </div>

          <p className="mt-3 text-sm text-warning">{result.notice}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            They must change it at first sign-in; the control plane stays closed to them until they
            do. Two-factor enrolment is required by{" "}
            {new Date(result.twoFactorRequiredBy).toLocaleDateString()}.
          </p>

          <Button className="mt-4" onClick={onDone}>
            Done
          </Button>
        </div>
      </div>
    </Card>
  );
}

function CreateStaff({ roles, onCreated }: { roles: StaffRole[]; onCreated: (r: ProvisionedStaff) => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ email: "", name: "", roleId: "", department: "" });

  const create = useMutation({
    mutationFn: () =>
      api.createStaff({
        email: form.email.trim(),
        name: form.name.trim(),
        roleId: form.roleId,
        department: form.department.trim() || undefined,
      }),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["staff"] });
      qc.invalidateQueries({ queryKey: ["rbac-roles"] });
      setForm({ email: "", name: "", roleId: "", department: "" });
      setOpen(false);
      onCreated(result);
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Couldn't provision the account."),
  });

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>
        <UserPlus className="size-4" /> Provision employee
      </Button>
    );
  }

  const ready = form.email.includes("@") && form.name.trim().length >= 2 && form.roleId;

  return (
    <Card className="w-full p-5">
      <p className="mb-4 font-semibold">Provision an employee account</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Work email">
          <Input
            type="email"
            value={form.email}
            placeholder="priya@cognibazaar.com"
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Field>
        <Field label="Full name">
          <Input
            value={form.name}
            placeholder="Priya Nair"
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <Field label="Role" hint="Decides which admin surfaces they can open.">
          <Select value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
            <option value="">Select a role…</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} — {r.permissions.length} permissions
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Department" hint="Optional; shown in the staff list.">
          <Input
            value={form.department}
            placeholder="Customer Operations"
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          />
        </Field>
      </div>
      <div className="mt-4 flex gap-2">
        <Button disabled={!ready || create.isPending} onClick={() => create.mutate()}>
          {create.isPending ? "Provisioning…" : "Provision"}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </Card>
  );
}

function StaffRow({ member, roles }: { member: StaffMember; roles: StaffRole[] }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [reset, setReset] = useState<string | null>(null);

  const mutate = useMutation({
    mutationFn: (body: { roleId?: string; suspended?: boolean }) =>
      api.updateStaff(member.userId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff account updated.");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Couldn't update the account."),
  });

  const resetPassword = useMutation({
    mutationFn: () => api.resetStaffPassword(member.userId),
    onSuccess: (r) => {
      setReset(r.temporaryPassword);
      qc.invalidateQueries({ queryKey: ["staff"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Couldn't reset the password."),
  });

  const revoke = useMutation({
    mutationFn: () => api.revokeStaff(member.userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff access revoked. The user account was kept for the audit trail.");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Couldn't revoke access."),
  });

  const suspended = member.status === "suspended";
  const tone: BadgeTone = suspended ? "destructive" : member.mustChangePassword ? "warning" : "success";
  const state = suspended ? "suspended" : member.mustChangePassword ? "password pending" : "active";

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 font-mono text-xs font-bold text-primary">
          {member.employeeId.replace("CB-", "")}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{member.name}</p>
            <Badge tone={tone}>{state}</Badge>
            {!member.twoFactorEnabled && <Badge tone="warning">2FA not enrolled</Badge>}
          </div>
          <p className="truncate text-sm text-muted-foreground">
            {member.email}
            {member.department ? ` · ${member.department}` : ""}
          </p>
        </div>

        <Select
          className="w-52"
          value={member.role.id}
          onChange={(e) => mutate.mutate({ roleId: e.target.value })}
          disabled={mutate.isPending}
        >
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Select>

        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={resetPassword.isPending}
            onClick={() => resetPassword.mutate()}
          >
            <KeyRound className="size-4" /> Reset password
          </Button>
          <Button
            variant={suspended ? "secondary" : "ghost"}
            disabled={mutate.isPending}
            onClick={() => mutate.mutate({ suspended: !suspended })}
          >
            {suspended ? "Restore" : "Suspend"}
          </Button>
          <Button
            variant="ghost"
            disabled={revoke.isPending}
            onClick={() => {
              if (confirm(`Revoke staff access for ${member.email}?`)) revoke.mutate();
            }}
          >
            Revoke
          </Button>
        </div>
      </div>

      {reset && (
        <div className="mt-3 rounded-xl border border-accent/40 bg-accent/5 p-3">
          <p className="text-sm font-medium">
            New temporary password — sessions revoked, shown once:
          </p>
          <code className="mt-1 inline-block select-all rounded bg-background px-2 py-1 font-mono text-sm">
            {reset}
          </code>
          <Button variant="ghost" className="ml-2" onClick={() => setReset(null)}>
            Dismiss
          </Button>
        </div>
      )}
    </Card>
  );
}

function RoleEditor({ role, catalog }: { role: StaffRole; catalog: PermissionDef[] }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<string[] | null>(null);
  const held = new Set(draft ?? role.permissions);
  const dirty = draft !== null && draft.slice().sort().join() !== role.permissions.slice().sort().join();

  const save = useMutation({
    mutationFn: () => api.updateRole(role.id, { permissions: draft ?? role.permissions }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rbac-roles"] });
      qc.invalidateQueries({ queryKey: ["my-permissions"] });
      setDraft(null);
      toast.success(`${role.name} updated. Staff on this role see the change immediately.`);
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Couldn't update the role."),
  });

  const byResource = useMemo(() => {
    const map = new Map<string, PermissionDef[]>();
    for (const p of catalog) {
      const list = map.get(p.resource) ?? [];
      list.push(p);
      map.set(p.resource, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [catalog]);

  const toggle = (key: string) => {
    const next = new Set(draft ?? role.permissions);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setDraft([...next]);
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="font-semibold">{role.name}</p>
            {role.isSystem && <Badge tone="muted">built-in</Badge>}
            <Badge tone="primary">{held.size} permissions</Badge>
            <Badge tone="default">
              {role.staffCount} {role.staffCount === 1 ? "person" : "people"}
            </Badge>
          </div>
          {role.description && (
            <p className="mt-0.5 text-sm text-muted-foreground">{role.description}</p>
          )}
        </div>
        {dirty && (
          <div className="flex gap-2">
            <Button disabled={save.isPending} onClick={() => save.mutate()}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
            <Button variant="ghost" onClick={() => setDraft(null)}>
              Discard
            </Button>
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {byResource.map(([resource, perms]) => (
          <div key={resource} className="rounded-xl border border-border p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {resource}
            </p>
            <div className="space-y-1.5">
              {perms.map((p) => (
                <label
                  key={p.key}
                  className="flex cursor-pointer items-start gap-2 text-sm"
                  title={p.description ?? undefined}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                    checked={held.has(p.key)}
                    onChange={() => toggle(p.key)}
                  />
                  <span className={held.has(p.key) ? "" : "text-muted-foreground"}>{p.action}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function StaffPage() {
  const [tab, setTab] = useState<"people" | "roles">("people");
  const [provisioned, setProvisioned] = useState<ProvisionedStaff | null>(null);

  const staff = useQuery({ queryKey: ["staff"], queryFn: api.staffList });
  const roles = useQuery({ queryKey: ["rbac-roles"], queryFn: api.rbacRoles });
  const catalog = useQuery({ queryKey: ["rbac-permissions"], queryFn: api.rbacPermissions });

  return (
    <div>
      <PageHeader
        title="Staff & Roles"
        description="Employee accounts and what each job function is allowed to do. Permissions are enforced by the API — hiding a page here does not, on its own, protect it."
        actions={
          tab === "people" && roles.data ? (
            <CreateStaff roles={roles.data} onCreated={setProvisioned} />
          ) : undefined
        }
      />

      {provisioned && (
        <div className="mb-6">
          <TemporaryPassword result={provisioned} onDone={() => setProvisioned(null)} />
        </div>
      )}

      <div className="mb-5 flex gap-1 rounded-xl bg-secondary/50 p-1">
        {(
          [
            ["people", "People", Users],
            ["roles", "Roles & permissions", ShieldCheck],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === key ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "people" ? (
        <QueryState isLoading={staff.isLoading} error={staff.error}>
          {(staff.data ?? []).length === 0 ? (
            <StatePanel title="No staff accounts yet" icon={<Users />}>
              Provision an employee to give them scoped access to the control plane instead of
              sharing the main admin login.
            </StatePanel>
          ) : (
            <div className="space-y-3">
              {(staff.data ?? []).map((m) => (
                <StaffRow key={m.id} member={m} roles={roles.data ?? []} />
              ))}
            </div>
          )}
        </QueryState>
      ) : (
        <QueryState isLoading={roles.isLoading} error={roles.error}>
          <div className="space-y-4">
            {(roles.data ?? []).map((r) => (
              <RoleEditor key={r.id} role={r} catalog={catalog.data ?? []} />
            ))}
          </div>
        </QueryState>
      )}
    </div>
  );
}
