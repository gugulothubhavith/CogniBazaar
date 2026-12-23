import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { useEntitySync } from "@/lib/use-entity-sync";
import { usePermissions } from "@/lib/use-permissions";
import { LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { Suspense, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Logo } from "./brand-logo";
import { PAGE_INFO, InfoPanel } from "./info-panel";
import { NAV, NAV_GROUPS } from "./nav";
import { Button, Spinner } from "./ui/primitives";

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = usePermissions();
  // Staff only see the surfaces their role can actually use. A group whose
  // every entry is filtered out drops its heading too, rather than leaving a
  // bare label over empty space.
  const visible = NAV.filter((n) => can(n.permission));

  return (
    <nav className="flex h-full flex-col gap-6 px-3 py-5">
      <NavLink to="/" className="px-2" onClick={onNavigate}>
        <Logo size={30} />
      </NavLink>

      <div className="flex-1 space-y-5 overflow-y-auto no-scrollbar">
        {NAV_GROUPS.filter((g) => visible.some((n) => n.group === g)).map((group) => (
          <div key={group}>
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
              {group}
            </p>
            <div className="space-y-0.5">
              {visible.filter((n) => n.group === group).map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-primary/15 text-primary"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                      )
                    }
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="flex-1">{item.label}</span>
                    {item.badge && (
                      <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card/40 p-3 text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5 font-semibold text-foreground">
          <ShieldCheck className="size-3.5 text-success" /> Control plane
        </p>
        <p className="mt-1">
          Changes here are pushed live to the storefront, desktop & mobile clients.
        </p>
      </div>
    </nav>
  );
}

export function Shell() {
  const { user, logout } = useAuth();
  // One socket subscription for the whole control plane: server-side changes
  // invalidate the matching caches, so panels update without a manual reload.
  useEntitySync();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const title = NAV.find((n) => n.to === location.pathname)?.label ?? "Admin";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-border bg-card/30 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute left-0 top-0 h-full w-72 border-r border-border bg-popover">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-xl lg:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            {mobileOpen ? <X /> : <Menu />}
          </Button>
          <h1 className="font-display text-lg font-bold">{title}</h1>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight">{user?.name}</p>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <span className="grid size-9 place-items-center rounded-full bg-aurora text-sm font-bold text-white">
              {user?.name?.[0]?.toUpperCase() ?? "A"}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {/* Rendered here rather than inside each page: one place to mount it,
              and a new route gets an explanation by adding a PAGE_INFO entry
              instead of editing the page component. */}
          <RouteInfo />
          {/* Pages are code-split (see App.tsx), so the boundary belongs here
              rather than around <Routes>: the sidebar, header and route
              explanation stay on screen while the next chunk loads, instead of
              the whole control plane blanking to a spinner on every navigation. */}
          <Suspense
            fallback={
              <div className="grid min-h-[40vh] place-items-center">
                <Spinner className="size-6" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

/**
 * The explanation panel for whatever route is open.
 *
 * Renders nothing for a route with no entry, so an unlisted page simply has no
 * panel rather than an empty box.
 */
function RouteInfo() {
  const { pathname } = useLocation();
  const info = PAGE_INFO[pathname];
  if (!info) return null;
  return <InfoPanel pageKey={pathname} info={info} />;
}
