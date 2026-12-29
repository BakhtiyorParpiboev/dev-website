import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ClerkProvider, useAuth } from "@clerk/react";
import { useLocation } from "wouter";
import { getGetAdminSessionQueryKey, getListPlaygroundWordsQueryKey, useGetAdminSession } from "@workspace/api-client-react";
import { usePreferences } from "@/lib/preferences";
import { basePath, clerkAppearance, clerkLocalization, clerkProxyUrl, clerkPubKey, stripBase } from "@/lib/clerk-config";

type Props = { onChange: (isOwner: boolean) => void };

/**
 * Loads Clerk on a public page only to keep the owner's session cookie fresh
 * and to ask the server whether the signed-in account is the owner. Showing
 * the controls is cosmetic: every write is authorized by the API.
 */
function OwnerReporter({ onChange, publicClient }: Props & { publicClient: QueryClient }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const session = useGetAdminSession({
    query: {
      enabled: isLoaded && !!isSignedIn,
      queryKey: [...getGetAdminSessionQueryKey(), userId ?? "signed-out"],
      staleTime: 60_000,
      retry: false,
    },
  });
  const isOwner = isLoaded && !!isSignedIn && session.data?.isAdmin === true;

  useEffect(() => { onChange(isOwner); }, [isOwner, onChange]);

  // A different account (or signing out) must never reuse the previous answer.
  useEffect(() => {
    if (!isLoaded) return;
    void publicClient.invalidateQueries({ queryKey: getListPlaygroundWordsQueryKey() });
  }, [isLoaded, userId, publicClient]);

  useEffect(() => () => onChange(false), [onChange]);
  return null;
}

export default function OwnerGate({ onChange }: Props) {
  const { t } = usePreferences();
  const [, setLocation] = useLocation();
  const publicClient = useQueryClient();
  const [ownerClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  }));

  useEffect(() => () => ownerClient.clear(), [ownerClient]);

  // Without a Clerk key nobody can be verified, so the game stays read-only.
  if (!clerkPubKey) return null;

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={clerkLocalization(t)}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={ownerClient}>
        <OwnerReporter onChange={onChange} publicClient={publicClient} />
      </QueryClientProvider>
    </ClerkProvider>
  );
}
