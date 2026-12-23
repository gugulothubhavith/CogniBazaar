import { History } from "lucide-react";
import { currentVersion, formatEffective, versionHistory } from "./policy-versions";

/**
 * Effective date and change log for a policy.
 *
 * Rendered above the body so the first thing a reader sees is when this version
 * took effect — a policy page without that is unverifiable, and "last updated"
 * alone does not say what changed.
 */
export function PolicyEffectiveDate({ slug }: { slug: string }) {
  const current = currentVersion(slug);
  if (!current) return null;

  return (
    <p className="text-sm text-muted-foreground">
      Version {current.version} · in force since {formatEffective(current.effective)}
    </p>
  );
}

export function PolicyVersionHistory({ slug }: { slug: string }) {
  const history = versionHistory(slug);
  // One entry is just the effective date again, already shown above.
  if (history.length < 2) return null;

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card/40 p-5">
      <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold">
        <History className="size-5 text-primary" /> What has changed
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Every version of this policy, and what was different about it.
      </p>

      <ol className="mt-4 space-y-4">
        {history.map((v) => (
          <li key={v.version} className="border-l-2 border-border pl-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">Version {v.version}</span>
              <span className="text-sm text-muted-foreground">
                {formatEffective(v.effective)}
              </span>
              {v.material && (
                // Flagged because a material change is the kind that triggers a
                // notice and, for consent-based processing, asking again.
                <span className="rounded-md bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
                  material change
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{v.summary}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
