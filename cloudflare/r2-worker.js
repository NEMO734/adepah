/**
 * =============================================================================
 * ADEPAH — Cloudflare R2 Media & Proof-of-Delivery Upload Worker
 * =============================================================================
 * Free Tier: 10 GB storage / month + $0 egress fees + 100k Worker requests/day.
 *
 * Setup in Cloudflare Dashboard:
 * 1. Create an R2 bucket named `adepah-media` (and optionally enable a Public r2.dev URL).
 * 2. Create a Cloudflare Worker, paste this file, and bind your R2 bucket as `MEDIA_BUCKET`.
 * 3. Add a Worker Secret named `UPLOAD_TOKEN` (any random string) and optional `PUBLIC_BASE_URL`.
 * 4. Put the Worker URL + token into `.env` as `R2_WORKER_URL` and `R2_WORKER_TOKEN`.
 *
 * Shared cleanly by both the Adepah Web App and future Flutter / React Native Mobile App.
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Upload-Key",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    const key = url.pathname.replace(/^\/+/, "");
    if (!key) {
      return Response.json({ ok: true, service: "adepah-r2-media-worker" }, { headers: cors });
    }

    // Public read for product images & proof-of-delivery photos
    if (request.method === "GET") {
      const obj = await env.MEDIA_BUCKET.get(key);
      if (!obj) {
        return new Response("Not Found", { status: 404, headers: cors });
      }
      const headers = new Headers(cors);
      obj.writeHttpMetadata(headers);
      headers.set("etag", obj.httpEtag);
      headers.set("cache-control", "public, max-age=31536000, immutable");
      return new Response(obj.body, { headers });
    }

    // Authenticated upload (PUT or POST)
    if (request.method === "PUT" || request.method === "POST") {
      const expected = env.UPLOAD_TOKEN;
      if (expected) {
        const auth = request.headers.get("Authorization") || "";
        if (auth !== `Bearer ${expected}`) {
          return Response.json({ ok: false, error: "Unauthorized" }, { status: 401, headers: cors });
        }
      }

      const contentType = request.headers.get("Content-Type") || "application/octet-stream";
      const body = await request.arrayBuffer();
      if (body.byteLength > 25 * 1024 * 1024) {
        return Response.json({ ok: false, error: "File exceeds 25MB limit." }, { status: 413, headers: cors });
      }

      await env.MEDIA_BUCKET.put(key, body, {
        httpMetadata: { contentType },
      });

      const base = (env.PUBLIC_BASE_URL || url.origin).replace(/\/+$/, "");
      return Response.json(
        {
          ok: true,
          key,
          url: `${base}/${key}`,
          size: body.byteLength,
        },
        { headers: cors },
      );
    }

    return new Response("Method Not Allowed", { status: 405, headers: cors });
  },
};
