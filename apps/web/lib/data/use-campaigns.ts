"use client";

import { API } from "@/lib/api-base";
import { useQuery } from "@tanstack/react-query";

/** Visual treatment for a hero campaign slide. */
export type CampaignBannerType =
  | "image"
  | "video"
  | "banner3d"
  | "ai_personalized"
  | "dynamic"
  | "countdown"
  | "festival"
  | "collection";

export type CampaignVariant = {
  id: string;
  label: string;
  headline?: string | null;
  image?: string | null;
  ctaLabel?: string | null;
  weight: number;
};

/** Live marketing campaign returned by `/campaigns/active`. */
export type Campaign = {
  id: string;
  name: string;
  type: string;
  bannerType: CampaignBannerType;
  headline?: string | null;
  subheadline?: string | null;
  image?: string | null;
  videoUrl?: string | null;
  ctaLabel?: string | null;
  ctaHref: string;
  gradient: string;
  placement: string;
  priority: number;
  countdownTo?: string | null;
  impressions: number;
  clicks: number;
  conversions: number;
  variants: CampaignVariant[];
};

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`API ${r.status}`);
  return (await r.json()) as T;
}

/**
 * Live active campaigns for a placement (priority-sorted, in-window). Polls
 * every 15s and refetches on focus so admin edits appear within seconds without
 * a refresh. Returns [] when the API is offline.
 */
export function useActiveCampaigns(
  placement = "hero",
  opts: { device?: string; region?: string } = {},
) {
  const { device, region } = opts;
  const q = useQuery({
    queryKey: ["campaigns-active", placement, device ?? "", region ?? ""],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ placement });
      if (device) params.set("device", device);
      if (region) params.set("region", region);
      return getJson<Campaign[]>(`${API}/api/campaigns/active?${params.toString()}`, signal);
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    staleTime: 5_000,
    retry: 1,
  });
  return { campaigns: q.data ?? [], isLoading: q.isLoading };
}

/** Fire-and-forget analytics beacon. Errors are swallowed by design. */
export function trackCampaign(id: string, event: "impression" | "click" | "conversion"): void {
  try {
    const body = JSON.stringify({ event });
    const url = `${API}/api/campaigns/${id}/track`;
    // Prefer sendBeacon so the request survives navigation (e.g. CTA clicks).
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore — analytics must never break the UI
  }
}
