"use client";

import { DevicesManager } from "@/components/account/devices-manager";

/**
 * Shopper-side device management.
 *
 * This route used to redirect straight to /account with a note that it shipped
 * "once list+revoke endpoints exist". They exist now, and revoking genuinely
 * ends the session rather than only hiding the row.
 */
export default function DevicesPage() {
  return <DevicesManager />;
}
