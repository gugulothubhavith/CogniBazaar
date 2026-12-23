import { Logo } from "@/components/brand-logo";
import { Button, Field, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email.trim(), password);
      toast.success("Welcome back, administrator.");
      navigate("/", { replace: true });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.offline
            ? "API offline — start the backend (npm run dev:api), then retry."
            : err.message
          : "Login failed. Please try again.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-60" />
      <div className="pointer-events-none absolute -left-40 -top-40 size-[36rem] rounded-full bg-primary/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 size-[36rem] rounded-full bg-accent/20 blur-[120px]" />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo size={40} />
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/50 px-3 py-1 text-xs font-semibold text-muted-foreground">
            <ShieldCheck className="size-3.5 text-success" /> Admin Control Plane
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-2xl border border-border bg-card/60 p-6 shadow-2xl backdrop-blur-2xl"
        >
          <div>
            <h1 className="font-display text-xl font-bold">Sign in</h1>
            <p className="text-sm text-muted-foreground">
              Control ads, releases, catalog & the whole marketplace.
            </p>
          </div>

          <Field label="Email">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
                required
              />
            </div>
          </Field>

          <Field label="Password">
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9"
                required
              />
            </div>
          </Field>

          <Button type="submit" variant="aurora" size="md" loading={loading} className="w-full">
            Sign in to control plane
          </Button>

          {import.meta.env.DEV && (
            <p className="rounded-xl border border-dashed border-border bg-background/40 p-3 text-center text-xs text-muted-foreground">
              Admin credentials are configured in <span className="font-semibold text-foreground">apps/api/.env</span> (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD)
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
