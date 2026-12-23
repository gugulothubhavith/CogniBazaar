"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function LogoutButton() {
  const router = useRouter();

  const signOut = () => {
    toast.success("Signed out — see you soon!");
    router.push("/login");
  };

  return (
    <button
      type="button"
      onClick={signOut}
      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
    >
      <LogOut className="size-4" />
      Sign out
    </button>
  );
}
