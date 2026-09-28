import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { StoreHeader } from "@/components/StoreHeader";
import { infoPages } from "@/data/info";

export const Route = createFileRoute("/info/$slug")({
  loader: ({ params }) => {
    const page = infoPages[params.slug];
    if (!page) throw notFound();
    return { page };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Page not found — Marketly" }, { name: "robots", content: "noindex" }] };
    const { title, body } = loaderData.page;
    return {
      meta: [
        { title: `${title} — Marketly` },
        { name: "description", content: body[0] },
        { property: "og:title", content: `${title} — Marketly` },
        { property: "og:description", content: body[0] },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  notFoundComponent: InfoNotFound,
  component: InfoPage,
});

function InfoNotFound() {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Page not found</h1>
        <Link to="/" className="mt-4 inline-block text-price hover:underline">Back to home</Link>
      </main>
    </div>
  );
}

function InfoPage() {
  const { page } = Route.useLoaderData();
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="font-display text-3xl font-bold">{page.title}</h1>
        <div className="mt-4 space-y-3 rounded-md bg-card p-6 text-sm shadow-sm">
          {page.body.map((p) => <p key={p}>{p}</p>)}
        </div>
        <Link to="/" className="mt-6 inline-block text-sm text-price hover:underline">← Continue shopping</Link>
      </main>
    </div>
  );
}
