import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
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
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="p5-panel p-8">
          <div className="flex justify-center">
            <RansomText text="PAGE NOT FOUND" size="md" />
          </div>
          <Link to="/" className="p5-btn-primary mt-6">
            ▶ Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}

function InfoPage() {
  const { page } = Route.useLoaderData();
  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-2xl px-4 py-10">
        <div className="flex items-center gap-3">
          <P5Star className="size-7" spin />
          <RansomText text={page.title} as="h1" size="lg" />
        </div>
        <div className="p5-panel mt-6 space-y-4 p-6 text-sm leading-relaxed text-white/90">
          {page.body.map((p) => (
            <p key={p} className="border-l-2 border-[#e60012] pl-3">
              {p}
            </p>
          ))}
        </div>
        <Link to="/" className="p5-btn-secondary mt-6 text-xs">
          ← Continue shopping
        </Link>
      </main>
    </div>
  );
}
