import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getToken } from "@/lib/api";
import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import UsersPage from "@/pages/UsersPage";
import VideosPage from "@/pages/VideosPage";
import SubscriptionsPage from "@/pages/SubscriptionsPage";
import AnalyticsPage from "@/pages/AnalyticsPage";
import ApiStatusPage from "@/pages/ApiStatusPage";
import SettingsPage from "@/pages/SettingsPage";
import LogsPage from "@/pages/LogsPage";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = getToken();
  if (!token) return <Redirect to="/login" />;
  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/">
        <RequireAuth>
          <DashboardPage />
        </RequireAuth>
      </Route>
      <Route path="/users">
        <RequireAuth>
          <UsersPage />
        </RequireAuth>
      </Route>
      <Route path="/videos">
        <RequireAuth>
          <VideosPage />
        </RequireAuth>
      </Route>
      <Route path="/subscriptions">
        <RequireAuth>
          <SubscriptionsPage />
        </RequireAuth>
      </Route>
      <Route path="/analytics">
        <RequireAuth>
          <AnalyticsPage />
        </RequireAuth>
      </Route>
      <Route path="/api-status">
        <RequireAuth>
          <ApiStatusPage />
        </RequireAuth>
      </Route>
      <Route path="/settings">
        <RequireAuth>
          <SettingsPage />
        </RequireAuth>
      </Route>
      <Route path="/logs">
        <RequireAuth>
          <LogsPage />
        </RequireAuth>
      </Route>
      <Route>
        <Redirect to="/" />
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
