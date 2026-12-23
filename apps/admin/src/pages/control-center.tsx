import { PageHeader, QueryState } from "@/components/page";
import { Badge, Card, StatePanel } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/cn";
import type { ScheduledItem } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { Link } from "react-router-dom";

const ENTITY_LINKS: Record<string, string> = {
  products: "/products",
  categories: "/categories",
  sellers: "/sellers",
  users: "/users",
  ads: "/ads",
  banners: "/banners",
  flags: "/flags",
  coupons: "/coupons",
  notifications: "/notifications",
  templates: "/notifications",
  complaints: "/support",
  invoices: "/support",
};

const phaseTone = (p: ScheduledItem["phase"]) =>
  p === "active" ? "success" : p === "upcoming" ? "accent" : "muted";

export function ControlCenterPage() {
  const ccQ = useQuery({ queryKey: ["control-center"], queryFn: () => api.controlCenter() });
  const cc = ccQ.data;

  return (
    <div>
      <PageHeader
        title="Control Center"
        description="Unified visibility across every entity, plus the promotion scheduler."
      />
      <QueryState isLoading={ccQ.isLoading} error={ccQ.error}>
        {cc && (
          <div className="space-y-8">
            {/* Entity counts */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Object.entries(cc.counts).map(([key, value]) => {
                const to = ENTITY_LINKS[key];
                const inner = (
                  <Card className="p-4 transition-colors hover:border-primary/40">
                    <p className="text-2xl font-bold">{value.toLocaleString("en-IN")}</p>
                    <p className="text-xs capitalize text-muted-foreground">{key}</p>
                  </Card>
                );
                return to ? (
                  <Link key={key} to={to}>
                    {inner}
                  </Link>
                ) : (
                  <div key={key}>{inner}</div>
                );
              })}
            </div>

            {/* Scheduler */}
            <div>
              <div className="mb-3 flex items-center gap-2">
                <CalendarClock className="size-4 text-primary" />
                <h2 className="font-semibold">Promotion scheduler</h2>
              </div>
              {cc.scheduled.length === 0 ? (
                <StatePanel title="Nothing scheduled" icon={<CalendarClock />}>
                  Banners and coupons with a start/end window appear here.
                </StatePanel>
              ) : (
                <div className="space-y-2.5">
                  {cc.scheduled.map((s) => (
                    <Card key={`${s.kind}-${s.id}`} className="flex items-center gap-4 p-4">
                      <Badge tone="muted">{s.kind}</Badge>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{s.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.startsAt ? formatDate(s.startsAt) : "anytime"} →{" "}
                          {s.endsAt ? formatDate(s.endsAt) : "no end"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!s.active && <Badge tone="muted">off</Badge>}
                        <Badge tone={phaseTone(s.phase)}>{s.phase}</Badge>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </QueryState>
    </div>
  );
}
