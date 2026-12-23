import { cn } from "@/lib/utils";

/** Soft animated auroral blobs for hero / section backgrounds (pure CSS, no JS). */
export function AuroraBackground({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}
    >
      <div className="absolute -left-1/4 -top-1/3 size-[60vw] rounded-full bg-primary/30 blur-[120px] animate-float" />
      <div className="absolute -right-[10%] -top-[10%] size-[45vw] rounded-full bg-accent/25 blur-[120px] animate-float [animation-delay:-2s]" />
      <div className="absolute -bottom-[20%] left-1/3 size-[50vw] rounded-full bg-fuchsia-500/20 blur-[140px] animate-float [animation-delay:-4s]" />
    </div>
  );
}
