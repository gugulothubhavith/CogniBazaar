import { AccountShell } from "@/components/account/account-shell";
import type { ReactNode } from "react";

/**
 * The frame is a client component because the whole account area is gated on a
 * session that only exists in the browser — see AccountShell for what signed-out
 * visitors get instead of an empty sidebar.
 */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
