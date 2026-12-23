import { PageHeader, QueryState } from "@/components/page";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/cn";
import type { Role, UserRow, UserStatus } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

const ROLE_TONE: Record<string, "primary" | "accent" | "success" | "muted"> = {
  admin: "primary",
  seller: "accent",
  customer: "success",
};

export function UsersPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const { user: me } = useAuth();
  const usersQ = useQuery({ queryKey: ["users"], queryFn: api.users });
  const [q, setQ] = useState("");
  const [role, setRole] = useState<Role | "">("");

  const invalidate = () => qc.invalidateQueries({ queryKey: ["users"] });
  const onError = (e: unknown) =>
    toast.error(
      e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?",
    );

  const roleMut = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) => api.setUserRole(id, role),
    onSuccess: () => {
      toast.success("Role updated.");
      invalidate();
    },
    onError,
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: UserStatus }) =>
      api.setUserStatus(id, status),
    onSuccess: (_d, { status }) => {
      toast.success(status === "suspended" ? "Account suspended." : "Account reactivated.");
      invalidate();
    },
    onError,
  });

  const users = usersQ.data ?? [];
  const filtered = useMemo(
    () =>
      users.filter(
        (u) =>
          (!role || u.role === role) &&
          (!q ||
            u.name.toLowerCase().includes(q.toLowerCase()) ||
            u.email.toLowerCase().includes(q.toLowerCase())),
      ),
    [users, q, role],
  );

  const counts = useMemo(() => {
    const c = { admin: 0, seller: 0, customer: 0 } as Record<string, number>;
    for (const u of users) c[u.role] = (c[u.role] ?? 0) + 1;
    return c;
  }, [users]);

  return (
    <div>
      <PageHeader
        title="Users"
        description="Every account on the platform — customers, sellers and administrators."
        actions={
          <div className="flex gap-2">
            <Badge tone="success">{counts.customer ?? 0} customers</Badge>
            <Badge tone="accent">{counts.seller ?? 0} sellers</Badge>
            <Badge tone="primary">{counts.admin ?? 0} admins</Badge>
          </div>
        }
      />

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name or email…"
          className="min-w-52 flex-1"
        />
        <Select
          value={role}
          onChange={(e) => setRole(e.target.value as Role | "")}
          className="w-40"
        >
          <option value="">All roles</option>
          <option value="customer">Customers</option>
          <option value="seller">Sellers</option>
          <option value="admin">Admins</option>
        </Select>
      </Card>

      <QueryState isLoading={usersQ.isLoading} error={usersQ.error}>
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-border text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Store</th>
                  <th className="px-4 py-3 text-right font-medium">Orders</th>
                  <th className="px-4 py-3 text-right font-medium">Joined</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u: UserRow) => {
                  const isSelf = me?.id === u.id;
                  const suspended = u.status === "suspended";
                  return (
                    <tr
                      key={u.id}
                      className="border-b border-border last:border-0 hover:bg-secondary/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold">
                            {u.name[0]?.toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {u.name}
                              {isSelf && (
                                <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>
                              )}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {isSelf ? (
                          <Badge tone={ROLE_TONE[u.role] ?? "muted"} className="capitalize">
                            {u.role}
                          </Badge>
                        ) : (
                          <Select
                            value={u.role}
                            onChange={(e) =>
                              roleMut.mutate({ id: u.id, role: e.target.value as Role })
                            }
                            className="h-8 w-28 text-xs"
                          >
                            <option value="customer">Customer</option>
                            <option value="seller">Seller</option>
                            <option value="admin">Admin</option>
                          </Select>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={suspended ? "destructive" : "success"}>
                          {suspended ? "Suspended" : "Active"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{u.seller?.name ?? "—"}</td>
                      <td className="px-4 py-3 text-right">{u._count?.orders ?? 0}</td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {u.createdAt ? formatDate(u.createdAt) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          {!isSelf && (
                            <Button
                              variant="outline"
                              size="sm"
                              className={suspended ? "text-success" : "text-destructive"}
                              loading={
                                statusMut.isPending && statusMut.variables?.id === u.id
                              }
                              onClick={() =>
                                statusMut.mutate({
                                  id: u.id,
                                  status: suspended ? "active" : "suspended",
                                })
                              }
                            >
                              {suspended ? "Reactivate" : "Suspend"}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </QueryState>
    </div>
  );
}
