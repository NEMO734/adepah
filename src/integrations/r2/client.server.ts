import crypto from "node:crypto";

/**
 * Cloudflare R2 Server Media Client (Zero external AWS SDK dependencies).
 * Supports:
 *   1. Cloudflare Worker Proxy (`R2_WORKER_URL` + optional `R2_WORKER_TOKEN`)
 *   2. Direct Cloudflare R2 S3-Compatible API (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`)
 *   3. Local Demo Fallback (returns an inline data URL / receipt when R2 env vars aren't configured yet)
 */

export type R2UploadResult = {
  ok: boolean;
  provider: "cloudflare-worker" | "cloudflare-r2-s3" | "local-fallback";
  key: string;
  url: string;
  sizeBytes: number;
};

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function encodeR2Key(key: string): string {
  return key
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

/**
 * Uploads a buffer directly to Cloudflare R2 via AWS Signature Version 4 (S3-compatible endpoint).
 */
async function uploadViaR2S3(input: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<R2UploadResult | null> {
  const accountId = process.env["R2_ACCOUNT_ID"]?.trim();
  const accessKeyId = process.env["R2_ACCESS_KEY_ID"]?.trim();
  const secretAccessKey = process.env["R2_SECRET_ACCESS_KEY"]?.trim();
  const bucket = process.env["R2_BUCKET_NAME"]?.trim() || "adepah-media";

  if (!accountId || !accessKeyId || !secretAccessKey) return null;

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${encodeURIComponent(bucket)}/${encodeR2Key(input.key)}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";

  const payloadHash = sha256Hex(input.body);
  const canonicalHeaders =
    `content-type:${input.contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(`https://${host}${canonicalUri}`, {
    method: "PUT",
    headers: {
      "Content-Type": input.contentType,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: authorization,
    },
    body: new Uint8Array(input.body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Cloudflare R2 S3 upload failed (${res.status}): ${errText}`);
  }

  const publicBase = (process.env["R2_PUBLIC_URL"] || `https://${host}/${bucket}`).replace(/\/+$/, "");
  return {
    ok: true,
    provider: "cloudflare-r2-s3",
    key: input.key,
    url: `${publicBase}/${encodeR2Key(input.key)}`,
    sizeBytes: input.body.byteLength,
  };
}

/**
 * Uploads a buffer to Cloudflare R2 via a Cloudflare Worker proxy (`cloudflare/r2-worker.js`).
 */
async function uploadViaWorker(input: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<R2UploadResult | null> {
  const workerUrl = process.env["R2_WORKER_URL"]?.trim().replace(/\/+$/, "");
  if (!workerUrl) return null;

  const headers: Record<string, string> = {
    "Content-Type": input.contentType,
  };
  const token = process.env["R2_WORKER_TOKEN"]?.trim();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${workerUrl}/${encodeR2Key(input.key)}`, {
    method: "PUT",
    headers,
    body: new Uint8Array(input.body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Cloudflare Worker upload failed (${res.status}): ${errText}`);
  }

  const json = (await res.json().catch(() => ({}))) as { url?: string };
  const publicBase = (process.env["R2_PUBLIC_URL"] || workerUrl).replace(/\/+$/, "");
  return {
    ok: true,
    provider: "cloudflare-worker",
    key: input.key,
    url: json.url || `${publicBase}/${encodeR2Key(input.key)}`,
    sizeBytes: input.body.byteLength,
  };
}

/**
 * Generates a time-limited AWS SigV4 presigned GET URL for private R2 objects (digital packs).
 */
export function createR2PresignedGetUrl(key: string, expiresInSeconds = 900): string | null {
  const accountId = process.env["R2_ACCOUNT_ID"]?.trim();
  const accessKeyId = process.env["R2_ACCESS_KEY_ID"]?.trim();
  const secretAccessKey = process.env["R2_SECRET_ACCESS_KEY"]?.trim();
  const bucket = process.env["R2_BUCKET_NAME"]?.trim() || "adepah-media";

  if (!accountId || !accessKeyId || !secretAccessKey) {
    const publicBase = (process.env["R2_PUBLIC_URL"] || process.env["R2_WORKER_URL"] || "").trim().replace(/\/+$/, "");
    return publicBase ? `${publicBase}/${encodeR2Key(key)}` : null;
  }

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${encodeURIComponent(bucket)}/${encodeR2Key(key)}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;

  const queryParams = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expiresInSeconds),
    "X-Amz-SignedHeaders": "host",
  });
  queryParams.sort();
  const canonicalQuery = queryParams.toString();

  const canonicalRequest = [
    "GET",
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, "auto");
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/**
 * Primary upload helper used by `/api/media/upload`.
 * Automatically tries Cloudflare Worker -> Direct R2 S3 -> Local Data URL fallback.
 */
export async function uploadMediaToR2(input: {
  folder: "products" | "pod" | "packs";
  fileName: string;
  contentType: string;
  base64Data: string;
}): Promise<R2UploadResult> {
  const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "upload.bin";
  const key = `${input.folder}/${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}-${safeName}`;
  const body = Buffer.from(input.base64Data, "base64");

  const workerResult = await uploadViaWorker({ key, body, contentType: input.contentType });
  if (workerResult) return workerResult;

  const s3Result = await uploadViaR2S3({ key, body, contentType: input.contentType });
  if (s3Result) return s3Result;

  // Local Demo Fallback when Cloudflare R2 keys are not yet configured
  return {
    ok: true,
    provider: "local-fallback",
    key,
    url: `data:${input.contentType};base64,${input.base64Data}`,
    sizeBytes: body.byteLength,
  };
}
