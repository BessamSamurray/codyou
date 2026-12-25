import { BRAND_NAME } from "@/lib/coddz";
import { getStoredT } from "@/lib/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { initSentry } from "../lib/sentry";
import { registerServiceWorker } from "../lib/push";
import { supabase } from "../integrations/supabase/client";
import { AuthContext, type AuthState } from "../lib/auth-context";
import {
  emptyActiveStore,
  pickActiveStore,
  type ActiveStore,
  type MembershipRow,
  type StoreRow,
} from "../lib/store-access";
import { LanguageProvider } from "../hooks/language-provider";
import { RealtimeProvider } from "@/components/realtime-provider";
import { Toaster } from "@/components/ui/sonner";
import { Illustration } from "@/components/illustration";
import type { User, Session } from "@supabase/supabase-js";

function NotFoundComponent() {
  const t = getStoredT();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-gutter-md bg-background px-4 text-center">
      <Illustration name="error" className="h-40 w-56" />
      <h1 className="font-headline text-headline-lg text-foreground">404</h1>
      <h2 className="font-headline text-title-lg text-foreground">{t.common.notFoundTitle}</h2>
      <p className="font-body text-body-md text-muted-foreground">{t.common.notFoundDesc}</p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {t.common.goHome}
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const t = getStoredT();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-gutter-md bg-background px-4 text-center">
      <Illustration name="error" className="h-40 w-56" />
      <h1 className="text-xl font-semibold tracking-tight text-foreground">
        {t.common.pageLoadErrorTitle}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">{t.common.pageLoadErrorDesc}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {t.common.tryAgain}
        </button>
        <a
          href="/"
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
        >
          {t.common.goHome}
        </a>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => {
    const t = getStoredT();
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
        { title: t.landing.metaTitle },
        { name: "description", content: t.landing.metaDescription },
        { property: "og:title", content: t.landing.metaTitle },
        { property: "og:description", content: t.landing.metaDescription },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "theme-color", content: "#2c6e49" },
      ],
      links: [
        {
          rel: "stylesheet",
          href: appCss,
        },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Tajawal:wght@400;500;700&family=Red+Hat+Mono:wght@400;500;600&display=swap",
        },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap",
        },
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
        { rel: "manifest", href: "/manifest.webmanifest" },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const t = getStoredT();
  return (
    <html lang="ar" dir="rtl">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var l=localStorage.getItem('coddz_lang');if(l==='fr'||l==='en'){document.documentElement.lang=l;document.documentElement.dir='ltr';}else if(l==='ar'){document.documentElement.lang='ar';document.documentElement.dir='rtl';}}catch(e){}})();",
          }}
        />
        <style>{`html{background-color:#ffffff;scrollbar-gutter:stable}body{margin:0;font-family:Inter,'Noto Sans Arabic',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}`}</style>
        <HeadContent />
      </head>
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:font-headline focus:text-label-md focus:text-on-primary"
        >
          {t.common.skipToContent}
        </a>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    session: null,
    loading: true,
    storeLoaded: false,
    storeId: null,
    storeName: null,
    storeWilaya: null,
    storePhone: null,
    onboardingCompleted: false,
    onboardingStep: 0,
    userRole: null,
  });

  const refreshSeq = useRef(0);

  const refreshStoreForUser = async (userId: string | null): Promise<ActiveStore> => {
    const seq = ++refreshSeq.current;
    const apply = (next: ActiveStore) => {
      if (seq !== refreshSeq.current) return;
      setAuthState((prev) => ({
        ...prev,
        storeLoaded: true,
        storeId: next.storeId,
        storeName: next.storeName,
        storeWilaya: next.storeWilaya,
        storePhone: next.storePhone,
        userRole: next.userRole,
        onboardingCompleted: next.onboardingCompleted,
        onboardingStep: next.onboardingStep,
      }));
    };

    if (!userId) {
      const empty = emptyActiveStore();
      apply(empty);
      return empty;
    }
    if (seq === refreshSeq.current) setAuthState((prev) => ({ ...prev, storeLoaded: false }));
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user ?? null;

      const { data: ownedRow } = await supabase
        .from("stores")
        .select("id, owner_id, name, wilaya, phone, onboarding_completed, onboarding_step")
        .eq("owner_id", userId)
        .limit(1)
        .maybeSingle();
      const ownedStore = (ownedRow as unknown as StoreRow | null) ?? null;

      // Team members are not store owners; their active store comes from user_roles.
      // RLS lets users read their own role rows and the stores they belong to.
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("store_id, role")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      const memberships = (roleRows ?? []) as MembershipRow[];
      const memberStoreIds = Array.from(new Set(memberships.map((row) => row.store_id))).filter(
        (id) => id !== ownedStore?.id,
      );
      let memberStores: StoreRow[] = [];
      if (memberStoreIds.length) {
        const { data } = await supabase
          .from("stores")
          .select("id, owner_id, name, wilaya, phone, onboarding_completed, onboarding_step")
          .in("id", memberStoreIds);
        memberStores = (data ?? []) as unknown as StoreRow[];
      }

      const active = pickActiveStore({ userId, ownedStore, memberships, memberStores });

      // Fill profile display_name from metadata if empty (once)
      if (user) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { data: profile } = await (supabase as any)
            .from("profiles")
            .select("display_name")
            .eq("id", user.id)
            .maybeSingle();
          if (profile && !profile.display_name) {
            const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
            const displayName = meta["full_name"]
              ? String(meta["full_name"])
              : meta["name"]
                ? String(meta["name"])
                : null;
            if (displayName) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              await (supabase as any)
                .from("profiles")
                .update({ display_name: displayName })
                .eq("id", user.id);
            }
          }
        } catch {
          // Ignore storage errors (private mode / quota / unavailable).
        }
      }

      // Backfill the owner's store from signup metadata if needed.
      if (active.isOwner && active.storeId && ownedStore && user) {
        const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
        const storeName = meta["store_name"] ? String(meta["store_name"]) : null;
        const wilaya = meta["wilaya"] ? String(meta["wilaya"]) : null;
        const carriers = Array.isArray(meta["carriers"]) ? (meta["carriers"] as string[]) : [];
        const currentWilaya = ownedStore.wilaya ?? null;
        const currentName = ownedStore.name ?? null;
        if ((!currentWilaya && wilaya) || (!currentName && storeName)) {
          await supabase
            .from("stores")
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .update({ name: storeName ?? undefined, wilaya: wilaya ?? undefined } as any)
            .eq("id", active.storeId);
        }
        if (carriers.length) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { data: existing } = await (supabase as any)
            .from("store_delivery_companies")
            .select("company")
            .eq("store_id", active.storeId);
          const existingSet = new Set((existing ?? []).map((r: { company: string }) => r.company));
          const toInsert = carriers
            .filter((c) => !existingSet.has(c))
            .map((c) => ({ store_id: active.storeId, company: c }));
          if (toInsert.length) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await (supabase as any).from("store_delivery_companies").insert(toInsert);
          }
        }
      }
      apply(active);
      return active;
    } catch {
      const empty = emptyActiveStore();
      apply(empty);
      return empty;
    }
  };

  useEffect(() => {
    void initSentry();
    void registerServiceWorker();
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const session = data.session ?? null;
      setAuthState((prev) => ({
        ...prev,
        user: session?.user ?? null,
        session,
        loading: false,
      }));
      refreshStoreForUser(session?.user?.id ?? null);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        event === "INITIAL_SESSION" ||
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        setAuthState((prev) => ({
          ...prev,
          user: session?.user ?? null,
          session: session ?? null,
          loading: false,
        }));
        refreshStoreForUser(session?.user?.id ?? null);
      }
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [router]);

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setAuthState({
      user: null,
      session: null,
      loading: false,
      storeLoaded: false,
      storeId: null,
      storeName: null,
      storeWilaya: null,
      storePhone: null,
      userRole: null,
      onboardingCompleted: false,
      onboardingStep: 0,
    });
    router.navigate({ to: "/", replace: true });
  };

  const value = {
    ...authState,
    signOut,
    refreshStore: (userId?: string | null) =>
      refreshStoreForUser(userId ?? authState.user?.id ?? null),
  };

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthContext.Provider value={value}>
          <RealtimeProvider>
            {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
            <Outlet />
            <Toaster position="top-center" richColors />
          </RealtimeProvider>
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
