/**
 * =============================================================================
 * COEUR LOGISTICS — Cloudflare R2 Media & Proof-of-Delivery Upload Worker
 * =============================================================================
 * Free Tier: 10 GB/month storage + $0 egress fees + 100k Worker requests/day.
 *
 * Setup:
 * 1. Create an R2 bucket named `coeur-logistics-media` in Cloudflare Dashboard.
 * 2. Create a Cloudflare Worker, paste this file, bind your R2 bucket as `MEDIA_BUCKET`.
 * 3. Add Worker Secret `UPLOAD_TOKEN` (any random string) and optional `PUBLIC_BASE_URL`.
 * 4. Add `R2_WORKER_URL` and `R2_WORKER_TOKEN` to `.env` (and Vercel env vars).
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    const key = url.pathname.replace(/^\/+/, "");
    if (!key) {
      return Response.json({ ok: true, service: "coeur-logistics-r2-worker" }, { headers: cors });
    }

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

    if (request.method === "PUT" || request.method === "POST") {
      if (env.UPLOAD_TOKEN) {
        const auth = request.headers.get("Authorization") || "";
        if (auth !== `Bearer ${env.UPLOAD_TOKEN}`) {
          return Response.json({ ok: false, error: "Unauthorized" }, { status: 401, headers: cors });
        }
      }

      const contentType = request.headers.get("Content-Type") || "application/octet-stream";
      const body = await request.arrayBuffer();
      if (body.byteLength > 20 * 1024 * 1024) {
        return Response.json({ ok: false, error: "File exceeds 20MB limit." }, { status: 413, headers: cors });
      }

      await env.MEDIA_BUCKET.put(key, body, { httpMetadata: { contentType } });

      const base = (env.PUBLIC_BASE_URL || url.origin).replace(/\/+$/, "");
      return Response.json(
        { ok: true, key, url: `${base}/${key}`, size: body.byteLength },
        { headers: cors },
      );
    }

    return new Response("Method Not Allowed", { status: 405, headers: cors });
  },
};
