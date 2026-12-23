import { PageHeader, QueryState } from "@/components/page";
import { CompanyIdentitySettings } from "@/components/settings/company-identity";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

/**
 * Company & Legal Identity.
 *
 * Kept separate from Platform & Fees on purpose: this page is about *who the
 * business is* (registered entity, tax identifiers, statutory officers,
 * published contacts, brand marks), whereas Platform & Fees is about *what the
 * business charges*. They share the AppSetting store but nothing else, and
 * mixing them made both harder to find.
 */
export function CompanyPage() {
  const settingsQ = useQuery({ queryKey: ["settings"], queryFn: () => api.settings() });

  return (
    <div>
      <PageHeader
        title="Company & legal identity"
        description="The registered entity behind the marketplace — printed on every invoice and shipping label, sent in every email, and published on the storefront footer and all legal pages."
      />

      <QueryState isLoading={settingsQ.isLoading} error={settingsQ.error}>
        <CompanyIdentitySettings settings={settingsQ.data ?? []} />
      </QueryState>
    </div>
  );
}
