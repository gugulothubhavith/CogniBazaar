"use client";

import { API } from "@/lib/api-base";
import { useQuery } from "@tanstack/react-query";

export type CmsBanner = {
  id: string;
  title: string;
  subtitle?: string | null;
  image?: string | null;
  href?: string | null;
  cta?: string | null;
  placement: string;
  gradient?: string | null;
  active: boolean;
  sortOrder: number;
};

export type CmsAd = {
  id: string;
  title: string;
  subtitle?: string | null;
  emoji?: string | null;
  image?: string | null;
  href?: string | null;
  gradient?: string | null;
  placement: string;
  column: number;
  active: boolean;
  sortOrder: number;
};

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`API ${r.status}`);
  return (await r.json()) as T;
}

/**
 * Live admin-managed banners for a placement. Polls every 10s and refetches on
 * window focus, so edits in the admin reflect on the storefront within seconds
 * without a manual refresh. Returns [] when the API is offline.
 */
export function useLiveBanners(placement: string) {
  const q = useQuery({
    queryKey: ["cms-banners", placement],
    queryFn: ({ signal }) =>
      getJson<CmsBanner[]>(
        `${API}/api/cms/banners?placement=${encodeURIComponent(placement)}&active=1`,
        signal,
      ),
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    staleTime: 5_000,
    retry: 1,
  });
  return { banners: q.data ?? [], isLoading: q.isLoading };
}

/** Live admin-managed ads for a placement (same polling behaviour as banners). */
export function useLiveAds(placement = "home") {
  const q = useQuery({
    queryKey: ["cms-ads", placement],
    queryFn: ({ signal }) =>
      getJson<CmsAd[]>(
        `${API}/api/cms/ads?placement=${encodeURIComponent(placement)}&active=1`,
        signal,
      ),
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    staleTime: 5_000,
    retry: 1,
  });
  return { ads: q.data ?? [], isLoading: q.isLoading };
}
