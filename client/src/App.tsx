import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Router, Switch } from "wouter";
import { localePath, splitLocalePath, translate } from "@shared/i18n";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LocaleProvider } from "./contexts/LocaleContext";
import Layout from "./components/atlas/Layout";
import { Loading } from "./components/atlas/Primitives";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

const DealDetail = lazy(() => import("./pages/DealDetail"));
const SearchPage = lazy(() => import("./pages/Search"));
const ComparePage = lazy(() => import("./pages/Compare"));
const RegionsPage = lazy(() => import("./pages/Regions"));
const WatchlistPage = lazy(() => import("./pages/Watchlist"));
const UpdatesPage = lazy(() => import("./pages/Updates"));
const MethodologyPage = lazy(() => import("./pages/Methodology"));
const PrivacyPage = lazy(() => import("./pages/Privacy"));

function LegacyRedirect() {
  // The server normally answers these with a redirect; this covers client-only navigation.
  useEffect(() => {
    const { locale, path } = splitLocalePath(window.location.pathname);
    window.location.replace(
      localePath(locale, path) + window.location.search + window.location.hash
    );
  }, []);
  return null;
}

export default function App() {
  const { locale, explicit } = splitLocalePath(window.location.pathname);
  if (!explicit) return <LegacyRedirect />;
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <LocaleProvider>
          <TooltipProvider>
            <Toaster position="bottom-right" />
            <Router base={`/${locale}`}>
              <Layout>
                <Suspense
                  fallback={
                    <div className="page-width">
                      <Loading label={translate(locale, "core.loading.view")} />
                    </div>
                  }
                >
                  <Switch>
                    <Route path="/" component={Home} />
                    <Route path="/deals" component={Home} />
                    <Route path="/deals/:id">
                      {params => <DealDetail id={params.id} />}
                    </Route>
                    <Route path="/search" component={SearchPage} />
                    <Route path="/compare" component={ComparePage} />
                    <Route path="/regions" component={RegionsPage} />
                    <Route path="/watchlist" component={WatchlistPage} />
                    <Route path="/updates" component={UpdatesPage} />
                    <Route path="/methodology" component={MethodologyPage} />
                    <Route path="/privacy" component={PrivacyPage} />
                    <Route path="/404" component={NotFound} />
                    <Route component={NotFound} />
                  </Switch>
                </Suspense>
              </Layout>
            </Router>
          </TooltipProvider>
        </LocaleProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
