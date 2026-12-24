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
    <div className="flex min-h-screen items-center justify-center bg-[#f6f6f7] px-4">
      <div className="coeur-surface max-w-md p-8 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-[#C8102E]">404</p>
        <h1 className="mt-2 text-2xl font-bold text-zinc-900">Page not found</h1>
        <p className="mt-2 text-sm text-zinc-600">
          We couldn&apos;t find that page. Head back to Coeur Logistics home to track or ship a parcel.
        </p>
        <Link to="/" className="coeur-btn-red mt-6">
          Back to Home
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f6f7] px-4">
      <div className="coeur-surface max-w-md p-8 text-center">
        <h1 className="text-xl font-bold text-zinc-900">Something went wrong</h1>
        <p className="mt-2 text-sm text-zinc-600">Please try reloading the page.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="coeur-btn-red"
          >
            Try Again
          </button>
          <a href="/" className="coeur-btn-outline">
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
      { title: "Coeur Logistics — Track, Ship & Deliver Across Ghana" },
      {
        name: "description",
        content: "Track parcels live, book fast deliveries from nearby hubs, and manage shipments with Coeur Logistics.",
      },
      { name: "theme-color", content: "#C8102E" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap",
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
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="bg-white text-zinc-900 antialiased">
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
