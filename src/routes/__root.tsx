import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "../styles.css?url";
import { AuthProvider } from "../lib/auth";
import { LogisticsProvider } from "../lib/logisticsStore";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090d16] px-4">
      <div className="coeur-card max-w-md p-8 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-sky-400">404 // Route Not Found</p>
        <h1 className="mt-2 text-2xl font-bold text-white">Tracking route unavailable</h1>
        <p className="mt-2 text-sm text-slate-400">
          The page you requested does not exist in Coeur Logistics.
        </p>
        <Link to="/" className="coeur-btn-primary mt-6">
          Back to Control Tower
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090d16] px-4">
      <div className="coeur-card max-w-md p-8 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-rose-400">System Error</p>
        <h1 className="mt-2 text-xl font-bold text-white">Something went wrong</h1>
        <p className="mt-2 text-sm text-slate-400">Try refreshing this view or returning home.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="coeur-btn-primary"
          >
            Retry
          </button>
          <a href="/" className="coeur-btn-secondary">
            Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Coeur Logistics — Multi-Hub Warehouse & Live Delivery Engine" },
      {
        name: "description",
        content:
          "Nearest-warehouse dispatch, append-only chain of custody, live mid-transit rerouting, and in-transit RTO handling.",
      },
      { name: "theme-color", content: "#090d16" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap",
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "manifest", href: "/manifest.webmanifest" },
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
      <body className="bg-[#090d16] text-slate-200 antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LogisticsProvider>
          <Outlet />
        </LogisticsProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
