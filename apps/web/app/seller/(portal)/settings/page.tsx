"use client";

import { LogOut, Mail, ShieldCheck, Store, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { SellerProfileForm } from "@/components/seller/seller-profile-form";
import { useAuth } from "@/lib/auth";
import { isSellerProfile, useSellerMe } from "@/lib/data/use-seller";

export default function SellerSettingsPage() {
  const { user, isAuthed, ready, logout } = useAuth();
  const me = useSellerMe(ready && isAuthed);
  const router = useRouter();

  const profile = isSellerProfile(me.data) ? me.data : null;

  const rows = [
    { icon: User, label: "Account name", value: user?.name },
    { icon: Mail, label: "Email", value: user?.email },
    { icon: Store, label: "Store", value: profile?.name },
    { icon: ShieldCheck, label: "Status", value: profile?.status },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Store & account settings</h1>
        <p className="mt-1 text-muted-foreground">
          Manage your seller profile, business details and account.
        </p>
      </div>

      {/* Account section */}
      <section className="rounded-2xl border border-border bg-card/40 p-5">
        <h2 className="font-display text-lg font-bold">Account</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {rows.map(({ icon: Icon, label, value }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-xl border border-border bg-secondary/30 p-3"
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="truncate text-sm font-medium capitalize">{value || "—"}</p>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            router.push("/login");
          }}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-destructive/40 px-4 py-2 text-sm font-semibold text-destructive transition hover:bg-destructive/10"
        >
          <LogOut className="size-4" /> Log out
        </button>
      </section>

      {/* Business profile */}
      {me.isLoading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-card/40" />
      ) : profile ? (
        <SellerProfileForm profile={profile} />
      ) : (
        <p className="rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
          Couldn't load your store profile. Make sure you're signed in as a seller.
        </p>
      )}
    </div>
  );
}
