"use client";

import { API } from "@/lib/api-base";
import { COMPANY_FALLBACK, type CompanyProfile } from "@/lib/data/company";
import { useQuery } from "@tanstack/react-query";

/**
 * Client-side access to the company identity registry.
 *
 * Server Components should call `getCompany()` from `lib/data/company` instead —
 * it is server-cached and keeps the details in the crawlable HTML. Use this hook
 * only where the surrounding component must be a Client Component (interactive
 * forms, dialogs).
 *
 * Never suspends and never throws: an unreachable API yields the complete-shaped
 * empty fallback, so callers can render blanks rather than crash.
 */
export function useCompany(): CompanyProfile {
  const q = useQuery({
    queryKey: ["company-profile"],
    queryFn: async ({ signal }) => {
      const res = await fetch(`${API}/api/settings/company`, { signal });
      if (!res.ok) throw new Error(`API ${res.status}`);
      return (await res.json()) as CompanyProfile;
    },
    // One minute, matching the Server Component backstop. An hour was tried and
    // made admin edits look like they had not saved. `CompanyLiveSync`
    // invalidates this key on the `company:updated` socket event, so in practice
    // a save lands immediately and this is only the fallback.
    staleTime: 60 * 1000,
    retry: 1,
  });
  return q.data ?? COMPANY_FALLBACK;
}
