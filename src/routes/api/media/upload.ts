import { createFileRoute } from "@tanstack/react-router";

import { uploadMediaToR2 } from "@/integrations/r2/client.server";

export const Route = createFileRoute("/api/media/upload")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as {
            folder?: "products" | "pod" | "packs";
            fileName?: string;
            contentType?: string;
            base64Data?: string;
          };

          const folder =
            body.folder === "pod" || body.folder === "packs" ? body.folder : "products";
          const fileName = String(body.fileName ?? "upload.jpg").trim();
          const contentType = String(body.contentType ?? "image/jpeg").trim();
          const base64Data = String(body.base64Data ?? "").trim();

          if (!base64Data) {
            return Response.json({ ok: false, error: "Missing base64Data payload." }, { status: 400 });
          }

          // ~10MB base64 ceiling for web uploads
          if (base64Data.length > 14_000_000) {
            return Response.json(
              { ok: false, error: "File too large. Keep uploads under 10 MB." },
              { status: 413 },
            );
          }

          const result = await uploadMediaToR2({
            folder,
            fileName,
            contentType,
            base64Data,
          });

          return Response.json(result);
        } catch (err) {
          const message = err instanceof Error ? err.message : "Cloudflare R2 upload failed.";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});
