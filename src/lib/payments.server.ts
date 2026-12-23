import crypto from "node:crypto";

import { createR2PresignedGetUrl } from "@/integrations/r2/client.server";

export type MomoNetwork = "MTN" | "Telecel" | "AT";

export type OtpRecord = {
  userId: string;
  phone: string;
  otpHash: string;
  expiresAt: number;
  verifiedAt?: number | undefined;
  attempts: number;
};

export type PaymentRecord = {
  reference: string;
  orderId: string;
  userId?: string | undefined;
  email: string;
  phone: string;
  network: MomoNetwork;
  provider: "paystack_momo" | "paystack_test" | "direct_momo";
  amountUsd: number;
  amountGhs: number;
  status: "pending" | "pending_verification" | "paid" | "failed";
  momoTxId?: string | undefined;
  paidAt?: string | undefined;
  productIds: string[];
};

export type DigitalAssetRecord = {
  productId: string;
  r2Key?: string | undefined;
  externalUrl?: string | undefined;
  fileName: string;
};

// Runtime stores for server-side OTPs, payment verifications, and R2 digital pack keys
const memoryOtps = new Map<string, OtpRecord>();
const memoryPayments = new Map<string, PaymentRecord>();
const memoryAssets = new Map<string, DigitalAssetRecord>();

const USD_TO_GHS = 15.5;

export function usdToGhs(usd: number): number {
  return Math.round(usd * USD_TO_GHS * 100) / 100;
}

export function normalizeGhanaPhone(raw: string): { e164: string; local: string } | null {
  const digits = raw.replace(/[^\d+]/g, "");
  if (!digits) return null;

  if (/^\+233\d{9}$/.test(digits)) {
    return { e164: digits, local: `0${digits.slice(4)}` };
  }
  if (/^233\d{9}$/.test(digits)) {
    return { e164: `+${digits}`, local: `0${digits.slice(3)}` };
  }
  if (/^0\d{9}$/.test(digits)) {
    return { e164: `+233${digits.slice(1)}`, local: digits };
  }
  if (/^\+\d{10,15}$/.test(digits)) {
    return { e164: digits, local: digits };
  }
  return null;
}

export function paystackProviderCode(network: MomoNetwork): "mtn" | "vod" | "atl" {
  if (network === "Telecel") return "vod";
  if (network === "AT") return "atl";
  return "mtn";
}

export function hashOtp(userId: string, phone: string, code: string): string {
  const secret = process.env["OTP_SECRET"] || "adepah-dev-otp-secret-change-me";
  return crypto.createHmac("sha256", secret).update(`${userId}:${phone}:${code}`).digest("hex");
}

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

export async function sendSmsOtp(
  phoneE164: string,
  code: string,
): Promise<{ deliveredVia: "arkesel" | "twilio" | "dev-sandbox"; devCode?: string }> {
  const message = `Adepah Seller Verification Code: ${code}. Expires in 10 minutes. Do not share this code.`;

  // 1. Arkesel SMS (Ghana)
  const arkeselKey = process.env["ARKESEL_API_KEY"];
  if (arkeselKey) {
    const sender = process.env["ARKESEL_SENDER_ID"] || "Adepah";
    const recipient = phoneE164.replace(/^\+/, "");
    const res = await fetch("https://sms.arkesel.com/api/v2/sms/send", {
      method: "POST",
      headers: {
        "api-key": arkeselKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({ sender, message, recipients: [recipient] }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Arkesel SMS failed (${res.status}): ${txt}`);
    }
    return { deliveredVia: "arkesel" };
  }

  // 2. Twilio SMS (Global)
  const twilioSid = process.env["TWILIO_ACCOUNT_SID"];
  const twilioToken = process.env["TWILIO_AUTH_TOKEN"];
  const twilioFrom = process.env["TWILIO_FROM_NUMBER"];
  if (twilioSid && twilioToken && twilioFrom) {
    const params = new URLSearchParams({ To: phoneE164, From: twilioFrom, Body: message });
    const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Twilio SMS failed (${res.status}): ${txt}`);
    }
    return { deliveredVia: "twilio" };
  }

  // 3. Dev Sandbox fallback when no SMS provider env key is set
  console.log(`[Adepah SMS Sandbox] OTP for ${phoneE164}: ${code}`);
  return { deliveredVia: "dev-sandbox", devCode: code };
}

export async function saveOtpRecord(record: OtpRecord): Promise<void> {
  memoryOtps.set(record.userId, record);
}

export async function getOtpRecord(userId: string): Promise<OtpRecord | null> {
  return memoryOtps.get(userId) ?? null;
}

export async function markShopPhoneVerified(_userId: string, _phoneE164: string): Promise<void> {
  // Persisted client-side to Firebase Firestore (`shops/{ownerId}`) via Creator Studio callback
}

export async function savePaymentRecord(record: PaymentRecord): Promise<void> {
  memoryPayments.set(record.reference, record);
}

export async function getPaymentRecord(reference: string): Promise<PaymentRecord | null> {
  return memoryPayments.get(reference) ?? null;
}

export function registerDigitalAsset(record: DigitalAssetRecord): void {
  memoryAssets.set(record.productId, record);
}

export function verifyPaystackWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = process.env["PAYSTACK_SECRET_KEY"];
  if (!secret || !signatureHeader) return false;
  const expected = crypto.createHmac("sha512", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(signatureHeader.trim(), "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export async function initializePaystackMomo(input: {
  reference: string;
  email: string;
  amountGhs: number;
  phoneLocal: string;
  network: MomoNetwork;
  callbackUrl: string;
  orderId: string;
}) {
  const secret = process.env["PAYSTACK_SECRET_KEY"];
  if (!secret) {
    return {
      mode: "sandbox" as const,
      reference: input.reference,
      authorizationUrl: null as string | null,
      displayText: `Sandbox MoMo prompt sent to ${input.phoneLocal} (${input.network}) for GHS ${input.amountGhs.toFixed(2)}.`,
    };
  }

  const amountPesewas = Math.max(100, Math.round(input.amountGhs * 100));
  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: amountPesewas,
      currency: "GHS",
      reference: input.reference,
      channels: ["mobile_money"],
      callback_url: input.callbackUrl,
      metadata: {
        order_id: input.orderId,
        momo_phone: input.phoneLocal,
        momo_network: input.network,
        momo_provider: paystackProviderCode(input.network),
      },
    }),
  });

  const body = (await res.json()) as {
    status: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };

  if (!res.ok || !body.status) {
    throw new Error(body.message || `Paystack initialize failed (${res.status})`);
  }

  return {
    mode: "live" as const,
    reference: body.data?.reference || input.reference,
    authorizationUrl: body.data?.authorization_url || null,
    displayText: "Redirecting to Paystack Mobile Money checkout...",
  };
}

export async function verifyPaystackReference(reference: string): Promise<{
  verified: boolean;
  status: string;
  amountGhs?: number | undefined;
  message: string;
}> {
  const secret = process.env["PAYSTACK_SECRET_KEY"];
  if (!secret) {
    const rec = await getPaymentRecord(reference);
    if (!rec) {
      return { verified: false, status: "not_found", message: "Unknown payment reference." };
    }
    return {
      verified: true,
      status: "paid",
      amountGhs: rec.amountGhs,
      message: "Verified in Paystack MoMo Sandbox mode.",
    };
  }

  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const body = (await res.json()) as {
    status: boolean;
    message?: string;
    data?: { status?: string; amount?: number; currency?: string };
  };

  if (!res.ok || !body.status || !body.data) {
    return { verified: false, status: "failed", message: body.message || "Paystack verification failed." };
  }

  const paid = body.data.status === "success";
  return {
    verified: paid,
    status: paid ? "paid" : body.data.status || "pending",
    amountGhs: typeof body.data.amount === "number" ? body.data.amount / 100 : undefined,
    message: paid ? "Paystack Mobile Money payment confirmed." : `Transaction status: ${body.data.status}`,
  };
}

/**
 * Mints a time-limited Cloudflare R2 presigned GET URL (15 min) for paid digital packs.
 */
export async function mintDigitalPackDownloadUrl(productId: string): Promise<{
  url: string;
  fileName: string;
  expiresInSeconds: number;
} | null> {
  const asset = memoryAssets.get(productId);
  if (!asset) return null;

  if (asset.r2Key) {
    const signedUrl = createR2PresignedGetUrl(asset.r2Key, 900);
    if (signedUrl) {
      return { url: signedUrl, fileName: asset.fileName, expiresInSeconds: 900 };
    }
  }
  if (asset.externalUrl) {
    return { url: asset.externalUrl, fileName: asset.fileName, expiresInSeconds: 900 };
  }
  return null;
}

export async function markOrderPaidInCloud(_orderId: string, _reference: string): Promise<void> {
  // Payment status is synchronized in StoreProvider -> Firebase Firestore upon verification
}
