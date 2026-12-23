import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ConnectivityGate } from "./components/connectivity-gate";
import { Shell } from "./components/shell";
import { Spinner } from "./components/ui/primitives";
import { ToastProvider } from "./components/ui/toast";
import { useAuth } from "./lib/auth";
import { LoginPage } from "./pages/login";
import { NotFoundPage } from "./pages/not-found";

// Every page below is code-split.
//
// They used to be 33 static imports, which meant the *sign-in screen* pulled the
// entire control plane: recharts, socket.io, the database table browser, the
// invoice renderer — everything, before the operator had typed a password. The
// `manualChunks` split in vite.config.ts did not help, because splitting only
// decides which file a module lands in; every chunk was still reachable from the
// entry graph and therefore still downloaded.
//
// LoginPage and NotFoundPage stay eager on purpose: the first is the only thing
// an unauthenticated visitor can see (lazy-loading it would add a round trip to
// the very first paint), and the second is small enough that a chunk costs more
// than it saves.
//
// Most pages are named exports, so they are remapped to the default shape
// React.lazy expects; `analytics` and `staff` are default exports already.
const named = <K extends string>(
  loader: () => Promise<Record<K, React.ComponentType>>,
  key: K,
) => lazy(() => loader().then((m) => ({ default: m[key] })));

const DashboardPage = named(() => import("./pages/dashboard"), "DashboardPage");
const ExecutivePage = named(() => import("./pages/executive"), "ExecutivePage");
const SocPage = named(() => import("./pages/soc"), "SocPage");
const ControlCenterPage = named(() => import("./pages/control-center"), "ControlCenterPage");
const CampaignsPage = named(() => import("./pages/campaigns"), "CampaignsPage");
const SalesPage = named(() => import("./pages/sales"), "SalesPage");
const DiscountsPage = named(() => import("./pages/discounts"), "DiscountsPage");
const AdsPage = named(() => import("./pages/ads"), "AdsPage");
const BannersPage = named(() => import("./pages/banners"), "BannersPage");
const CouponsPage = named(() => import("./pages/coupons"), "CouponsPage");
const SubscriptionsPage = named(() => import("./pages/subscriptions"), "SubscriptionsPage");
const PlatformPage = named(() => import("./pages/platform"), "PlatformPage");
const CompanyPage = named(() => import("./pages/company"), "CompanyPage");
const NotificationsPage = named(() => import("./pages/notifications"), "NotificationsPage");
const SupportPage = named(() => import("./pages/support"), "SupportPage");
const ReturnsPage = named(() => import("./pages/returns"), "ReturnsPage");
const BugsPage = named(() => import("./pages/bugs"), "BugsPage");
const OrdersPage = named(() => import("./pages/orders"), "OrdersPage");
const InvoicesPage = named(() => import("./pages/invoices"), "InvoicesPage");
const SchedulerPage = named(() => import("./pages/scheduler"), "SchedulerPage");
const AiOsPage = named(() => import("./pages/ai-os"), "AiOsPage");
const DatabasePage = named(() => import("./pages/database"), "DatabasePage");
const ModerationPage = named(() => import("./pages/moderation"), "ModerationPage");
const FlagsPage = named(() => import("./pages/flags"), "FlagsPage");
const ReleasesPage = named(() => import("./pages/releases"), "ReleasesPage");
const ProductsPage = named(() => import("./pages/products"), "ProductsPage");
const CategoriesPage = named(() => import("./pages/categories"), "CategoriesPage");
const SellersPage = named(() => import("./pages/sellers"), "SellersPage");
const UsersPage = named(() => import("./pages/users"), "UsersPage");
const AnalyticsPage = lazy(() => import("./pages/analytics"));
const StaffPage = lazy(() => import("./pages/staff"));

export function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <Spinner className="size-8" />
      </div>
    );
  }

  return (
    <ToastProvider>
      {/* Outside the auth branch: an operator who loses connectivity on the
          sign-in screen needs the same explanation as one who loses it mid-edit,
          and without this they would only see a login that silently fails. */}
      <ConnectivityGate />
      {!user ? (
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<LoginPage />} />
        </Routes>
      ) : (
        <Routes>
          <Route path="/login" element={<Navigate to="/" replace />} />
          {/* Shell wraps its <Outlet /> in Suspense, so the sidebar and header
              stay put while the next page's chunk arrives. */}
          <Route element={<Shell />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/executive" element={<ExecutivePage />} />
            <Route path="/soc" element={<SocPage />} />
            <Route path="/control-center" element={<ControlCenterPage />} />
            <Route path="/campaigns" element={<CampaignsPage />} />
            <Route path="/sales" element={<SalesPage />} />
            <Route path="/discounts" element={<DiscountsPage />} />
            <Route path="/ads" element={<AdsPage />} />
            <Route path="/banners" element={<BannersPage />} />
            <Route path="/coupons" element={<CouponsPage />} />
            <Route path="/subscriptions" element={<SubscriptionsPage />} />
            <Route path="/platform" element={<PlatformPage />} />
            <Route path="/company" element={<CompanyPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/returns" element={<ReturnsPage />} />
            <Route path="/bugs" element={<BugsPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/scheduler" element={<SchedulerPage />} />
            <Route path="/ai-os" element={<AiOsPage />} />
            <Route path="/database" element={<DatabasePage />} />
            <Route path="/moderation" element={<ModerationPage />} />
            <Route path="/flags" element={<FlagsPage />} />
            <Route path="/releases" element={<ReleasesPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/sellers" element={<SellersPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/staff" element={<StaffPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      )}
    </ToastProvider>
  );
}
