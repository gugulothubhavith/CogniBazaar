"use client";

import { DevicesManager } from "@/components/account/devices-manager";

/**
 * Seller-side device management.
 *
 * Same component and same endpoints as the shopper account area: a seller's
 * session is a session, and a seller signing in on a shared warehouse machine
 * needs to end that session exactly as much as a shopper does. Only the chrome
 * around it differs, which the portal layout already provides.
 */
export default function SellerDevicesPage() {
  return <DevicesManager />;
}
