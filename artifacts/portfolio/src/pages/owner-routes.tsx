import { usePreferences, type Message } from "@/lib/preferences";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ClerkProvider, SignIn, SignUp, useClerk } from "@clerk/react";
import { Route, Switch, useLocation } from "wouter";
import Admin from "@/pages/admin";
import { useSeo } from "@/lib/seo";
import { basePath, clerkAppearance, clerkLocalization, clerkProxyUrl, clerkPubKey, stripBase } from "@/lib/clerk-config";

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");
}

function AuthLayout({ children, title }: { children: ReactNode; title: Message }) {
  const { t } = usePreferences();
  useSeo({ title: t(title), description: t("Owner sign-in for the portfolio of Parpiboev Bakhtiyor."), noindex: true });
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 py-16">
      <a href={`${basePath}/`} className="absolute left-5 top-5 text-sm text-muted-foreground hover:text-foreground md:left-8">Parpiboev Bakhtiyor</a>
      {children}
      <p className="mt-8 max-w-sm text-center text-xs text-muted-foreground">{t("Sign-in is only for the site owner. All projects and writing are public.")}</p>
    </div>
  );
}

function SignInPage() {
  return (
    <AuthLayout title="Sign in">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} fallbackRedirectUrl={`${basePath}/admin`} />
    </AuthLayout>
  );
}

function SignUpPage() {
  return (
    <AuthLayout title="Create account">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} fallbackRedirectUrl={`${basePath}/admin`} />
    </AuthLayout>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

export default function OwnerRoutes() {
  const { t } = usePreferences();
  const [, setLocation] = useLocation();
  const publicQueryClient = useQueryClient();
  const [ownerQueryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  }));

  useEffect(() => () => {
    void publicQueryClient.invalidateQueries();
  }, [publicQueryClient]);

  return (
    <ClerkProvider
      publishableKey={clerkPubKey!}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={clerkLocalization(t)}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={ownerQueryClient}>
        <ClerkQueryClientCacheInvalidator />
        <Switch>
          <Route path="/admin" component={Admin} />
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
        </Switch>
      </QueryClientProvider>
    </ClerkProvider>
  );
}
