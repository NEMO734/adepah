import { createFileRoute } from "@tanstack/react-router";

import {
  getOtpRecord,
  hashOtp,
  markShopPhoneVerified,
  normalizeGhanaPhone,
  saveOtpRecord,
} from "@/lib/payments.server";

export const Route = createFileRoute("/api/seller/verify-otp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as { userId?: string; phone?: string; code?: string };
          const userId = String(body.userId ?? "").trim();
          const code = String(body.code ?? "").replace(/\D/g, "");
          const normalized = normalizeGhanaPhone(String(body.phone ?? ""));

          if (!userId || !normalized || code.length !== 6) {
            return Response.json({ ok: false, error: "Enter the 6-digit SMS code sent to your phone." }, { status: 400 });
          }

          const record = await getOtpRecord(userId);
          if (!record || record.phone !== normalized.e164) {
            return Response.json({ ok: false, error: "Request a fresh SMS code first." }, { status: 400 });
          }
          if (record.attempts >= 5) {
            return Response.json({ ok: false, error: "Too many attempts. Request a new SMS code." }, { status: 429 });
          }
          if (Date.now() > record.expiresAt) {
            return Response.json({ ok: false, error: "Code expired. Request a new SMS code." }, { status: 400 });
          }

          const expectedHash = hashOtp(userId, normalized.e164, code);
          if (expectedHash !== record.otpHash) {
            await saveOtpRecord({ ...record, attempts: record.attempts + 1 });
            return Response.json({ ok: false, error: "Incorrect SMS verification code." }, { status: 400 });
          }

          const verifiedAt = Date.now();
          await saveOtpRecord({ ...record, verifiedAt, otpHash: "" });
          await markShopPhoneVerified(userId, normalized.e164);

          return Response.json({
            ok: true,
            phone: normalized.e164,
            verifiedAt,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Could not verify SMS code.";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});
