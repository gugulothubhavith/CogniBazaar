import { PageHeader, QueryState } from "@/components/page";
import { Modal } from "@/components/ui/modal";
import { Badge, Button, Card, StatePanel, Textarea } from "@/components/ui/primitives";
import { ApiError, api } from "@/lib/api";
import type { AiInsight, AiJob, AiModuleInfo } from "@/lib/types";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  Brain,
  DollarSign,
  FileText,
  Headphones,
  Image,
  LineChart,
  type LucideIcon,
  Mail,
  Megaphone,
  ShieldAlert,
  Sparkles,
  Star,
  Store,
  Tag,
  TrendingUp,
  Users,
  Wand2,
} from "lucide-react";
import { useState } from "react";

// Map the lucide icon-name string returned by the API to a component. Anything
// not in the map falls back to Sparkles so cards always render an icon.
const ICONS: Record<string, LucideIcon> = {
  Brain,
  TrendingUp,
  Megaphone,
  Boxes,
  Headphones,
  ShieldAlert,
  DollarSign,
  Tag,
  Sparkles,
  Image,
  Mail,
  Bell,
  FileText,
  Star,
  Users,
  LineChart,
  Wand2,
  Store,
  Activity,
  BarChart3,
};
const iconFor = (name: string): LucideIcon => ICONS[name] ?? Sparkles;

type BadgeTone = "default" | "primary" | "accent" | "success" | "warning" | "destructive" | "muted";
const severityTone = (severity: string): BadgeTone => {
  if (severity === "warn" || severity === "warning") return "warning";
  if (severity === "critical") return "destructive";
  return "accent";
};

export function AiOsPage() {
  const modulesQ = useQuery({ queryKey: ["ai-modules"], queryFn: () => api.aiModules() });
  const insightsQ = useQuery({ queryKey: ["ai-insights"], queryFn: () => api.aiInsights() });
  const jobsQ = useQuery({ queryKey: ["ai-jobs"], queryFn: () => api.aiJobs() });

  const [running, setRunning] = useState<AiModuleInfo | null>(null);
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState<AiJob | null>(null);

  const runMut = useMutation({
    mutationFn: (vars: { module: string; prompt?: string }) => api.aiRun(vars.module, vars.prompt),
    onSuccess: (job) => {
      setResult(job);
      jobsQ.refetch();
    },
  });

  const openRun = (m: AiModuleInfo) => {
    setRunning(m);
    setPrompt("");
    setResult(null);
  };
  const closeRun = () => {
    setRunning(null);
    setResult(null);
    setPrompt("");
  };

  const modules = modulesQ.data ?? [];
  const insights = insightsQ.data ?? [];
  const jobs = jobsQ.data ?? [];
  const runError = runMut.error;

  return (
    <div>
      <PageHeader
        title="AI Commerce OS"
        description="Eighteen autonomous AI modules — pricing, demand, marketing, support, fraud and more — orchestrating the marketplace in real time."
      />

      <QueryState isLoading={modulesQ.isLoading} error={modulesQ.error}>
        {modules.length === 0 ? (
          <StatePanel title="No AI modules online" icon={<Brain />}>
            The AI operating system hasn't reported any modules yet.
          </StatePanel>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {modules.map((m) => {
              const Icon = iconFor(m.icon);
              return (
                <Card key={m.key} className="flex flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30">
                      <Icon className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold">{m.label}</p>
                        <Badge tone="success">online</Badge>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{m.description}</p>
                    </div>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-accent">{m.metric}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {m.runs.toLocaleString("en-IN")} runs
                      </p>
                    </div>
                    <Button variant="aurora" size="sm" onClick={() => openRun(m)}>
                      <Sparkles /> Run
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </QueryState>

      {/* Insights */}
      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-bold">AI insights</h2>
        <QueryState isLoading={insightsQ.isLoading} error={insightsQ.error}>
          {insights.length === 0 ? (
            <StatePanel title="No insights yet" icon={<LineChart />}>
              Run a module to surface insights here.
            </StatePanel>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {insights.map((i: AiInsight) => (
                <Card key={i.id} className="p-4">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate font-semibold">{i.title}</p>
                    <Badge tone={severityTone(i.severity)}>{i.severity}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{i.body}</p>
                  {i.metric && <p className="mt-2 text-sm font-semibold text-accent">{i.metric}</p>}
                </Card>
              ))}
            </div>
          )}
        </QueryState>
      </section>

      {/* Recent jobs */}
      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-bold">Recent jobs</h2>
        <QueryState isLoading={jobsQ.isLoading} error={jobsQ.error}>
          {jobs.length === 0 ? (
            <StatePanel title="No jobs run yet" icon={<Activity />}>
              Generated jobs appear here as modules execute.
            </StatePanel>
          ) : (
            <Card className="divide-y divide-border">
              {jobs.map((j: AiJob) => (
                <div key={j.id} className="flex items-center gap-3 p-3">
                  <Badge tone="primary">{j.module}</Badge>
                  <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                    {j.result ?? j.prompt ?? "—"}
                  </p>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {j.createdAt ? new Date(j.createdAt).toLocaleString("en-IN") : ""}
                  </span>
                </div>
              ))}
            </Card>
          )}
        </QueryState>
      </section>

      {/* Run modal */}
      <Modal
        open={!!running}
        onClose={closeRun}
        title={running ? `Run · ${running.label}` : "Run module"}
        description={running?.description}
      >
        {running && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted-foreground">Prompt (optional)</span>
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Add extra context for this run…"
              />
            </div>

            {runError && (
              <p className="text-sm text-destructive">
                {runError instanceof ApiError ? runError.message : "Couldn't run this module."}
              </p>
            )}

            {result && (
              <div className="rounded-xl border border-border bg-background/50 p-4">
                <div className="mb-2 flex items-center gap-2">
                  <Sparkles className="size-4 text-accent" />
                  <span className="text-xs font-semibold text-muted-foreground">Result</span>
                </div>
                <p className="whitespace-pre-wrap text-sm">{result.result ?? "No output returned."}</p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="ghost" type="button" onClick={closeRun}>
                Close
              </Button>
              <Button
                variant="aurora"
                type="button"
                loading={runMut.isPending}
                onClick={() => runMut.mutate({ module: running.key, prompt: prompt || undefined })}
              >
                <Sparkles /> {result ? "Run again" : "Generate"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
