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
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { StoreProvider } from "../lib/store";
import { LocaleProvider } from "../lib/locale";
import { AuthProvider } from "../lib/auth";
import { StoreFooter } from "../components/StoreFooter";
import { loadSellerProducts } from "../lib/sellerCatalog";
import { P5RouteTransition } from "../components/p5/P5RouteTransition";
import { RansomText } from "../components/p5/RansomText";
import { initP5AudioDelegation } from "../lib/p5-sfx";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 p5-halftone">
      <div className="p5-panel max-w-lg p-8 text-center">
        <div className="inline-block bg-[#e60012] border-2 border-white px-4 py-1 -rotate-3 font-comic text-5xl text-[#ffe600] shadow-[4px_4px_0_#000]">
          404 // DEAD END
        </div>
        <div className="mt-5 flex justify-center">
          <RansomText text="PAGE NOT FOUND" size="md" />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          The route you&apos;re looking for doesn&apos;t exist or has vanished into Mementos.
        </p>
        <div className="mt-6">
          <Link to="/" className="p5-btn-primary">
            ▶ Return to Base
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 p5-halftone">
      <div className="p5-panel max-w-lg p-8 text-center">
        <div className="flex justify-center">
          <RansomText text="SYSTEM AMBUSH" size="md" />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Something went wrong loading this page. Try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="p5-btn-primary"
          >
            ▶ Try Again
          </button>
          <a href="/" className="p5-btn-secondary">
            Go Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: () => loadSellerProducts(),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Marketly — Phantom Deals & Live Delivery Radar" },
      { name: "description", content: "Browse, steal the deals, and track your delivery live in high-contrast style." },
      { property: "og:title", content: "Marketly — Phantom Deals & Live Delivery Radar" },
      { property: "og:description", content: "Browse, steal the deals, and track your delivery live." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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
        href: "https://fonts.googleapis.com/css2?family=Anton&family=Bangers&family=Bebas+Neue&family=Chakra+Petch:ital,wght@0,400;0,600;0,700;1,700&display=swap",
      },
      { rel: "icon", href: "/favicon.svg?v=p5", type: "image/svg+xml" },
      { rel: "alternate icon", href: "/favicon.ico?v=p5", type: "image/x-icon" },
    ],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body className="bg-[#070607] text-foreground antialiased selection:bg-[#e60012] selection:text-[#ffe600]">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    return initP5AudioDelegation();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <LocaleProvider>
        <AuthProvider>
          <StoreProvider>
            <P5RouteTransition />
            <Outlet />
            <StoreFooter />
          </StoreProvider>
        </AuthProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );
}
