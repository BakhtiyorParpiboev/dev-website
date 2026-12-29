import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Route, Switch, useLocation, useRoute, Router as WouterRouter } from "wouter";
import { ErrorBoundary } from "@/components/error-boundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import WorkingOn from "@/pages/working-on";
import Playground from "@/pages/playground";
import TalkWithMe from "@/pages/talk-with-me";
import ContentList from "@/pages/content-list";
import ContentDetail from "@/pages/content-detail";
import { usePreferences } from "@/lib/preferences";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } } });

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const OwnerRoutes = lazy(() => import("@/pages/owner-routes"));
const WordBubbles = lazy(() => import("@/pages/games/word-bubbles"));

function WordBubblesRoute() {
  const { t } = usePreferences();
  return (
    <Suspense fallback={<p role="status" className="p-8 pt-28 text-center text-muted-foreground">{t("Loading game…")}</p>}>
      <WordBubbles />
    </Suspense>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function ScrollTop() {
  const [location] = useLocation();
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [location]);
  return null;
}

function Routes() {
  const { t } = usePreferences();
  const [isAdmin] = useRoute("/admin");
  const [isSignIn] = useRoute("/sign-in/*?");
  const [isSignUp] = useRoute("/sign-up/*?");

  if (isAdmin || isSignIn || isSignUp) {
    return (
      <RoutedErrorBoundary>
        <ScrollTop />
        <Suspense fallback={<p role="status" className="p-8 text-center">{t("Loading owner tools…")}</p>}>
          <OwnerRoutes />
        </Suspense>
      </RoutedErrorBoundary>
    );
  }

  return (
    <RoutedErrorBoundary>
      <ScrollTop />
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/projects">{() => <ContentList kind="project" />}</Route>
        <Route path="/projects/:slug">{() => <ContentDetail kind="project" />}</Route>
        <Route path="/working-on" component={WorkingOn} />
        <Route path="/playground" component={Playground} />
        <Route path="/playground/word-bubbles" component={WordBubblesRoute} />
        <Route path="/talkwithme" component={TalkWithMe} />
        <Route path="/blog">{() => <ContentList kind="blog" />}</Route>
        <Route path="/blog/:slug">{() => <ContentDetail kind="blog" />}</Route>
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Routes />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </WouterRouter>
  );
}

export default App;
