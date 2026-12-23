import { ApiError } from "@/lib/api";
import { AlertTriangle, ServerCrash } from "lucide-react";
import type { ReactNode } from "react";
import { Spinner, StatePanel } from "./ui/primitives";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight lg:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Renders loading / error / offline states for a TanStack Query, or the children. */
export function QueryState({
  isLoading,
  error,
  children,
}: {
  isLoading: boolean;
  error: unknown;
  children: ReactNode;
}) {
  if (isLoading) {
    return (
      <div className="grid place-items-center py-24">
        <Spinner className="size-7" />
      </div>
    );
  }
  if (error) {
    const offline = error instanceof ApiError && error.offline;
    return (
      <StatePanel
        icon={offline ? <ServerCrash /> : <AlertTriangle />}
        title={offline ? "Backend API is offline" : "Couldn't load this data"}
      >
        {offline ? (
          <>
            Start the backend from the repo root:{" "}
            <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">
              npm run dev:api
            </code>{" "}
            — it serves on <span className="font-mono">:4000</span>. The admin proxies{" "}
            <span className="font-mono">/api</span> to it.
          </>
        ) : (
          (error instanceof Error && error.message) || "An unexpected error occurred."
        )}
      </StatePanel>
    );
  }
  return <>{children}</>;
}
