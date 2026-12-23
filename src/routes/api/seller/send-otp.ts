import { createFileRoute } from "@tanstack/react-router";

import {
  generateSixDigitOtp,
  hashOtp,
  normalizeGhanaPhone,
  saveOtpRecord,
  sendSmsOtp,
} from "@/lib/payments.server";

export const Route = createFileRoute("/api/seller/send-otp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as { userId?: string; phone?: string };
          const userId = String(body.userId ?? "").trim();
          const normalized = normalizeGhanaPhone(String(body.phone ?? ""));

          if (!userId) {
            return Response.json({ ok: false, error: "Sign in first to verify your phone number." }, { status: 401 });
          }
          if (!normalized) {
            return Response.json(
              { ok: false, error: "Enter a valid Ghana phone number (e.g. 0241234567 or +233241234567)." },
              { status: 400 },
            );
          }

          const code = generateSixDigitOtp();
          const otpHash = hashOtp(userId, normalized.e164, code);
          const expiresAt = Date.now() + 10 * 60 * 1000;

          await saveOtpRecord({
            userId,
            phone: normalized.e164,
            otpHash,
            expiresAt,
            attempts: 0,
          });

          const sms = await sendSmsOtp(normalized.e164, code);
          return Response.json({
            ok: true,
            phone: normalized.e164,
            deliveredVia: sms.deliveredVia,
            devCode: sms.devCode,
            message:
              sms.deliveredVia === "dev-sandbox"
                ? `Dev SMS Sandbox active (set ARKESEL_API_KEY or TWILIO_* for live SMS). Your test code is ${sms.devCode}.`
                : `6-digit verification code sent via SMS to ${normalized.e164}.`,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Could not send SMS code.";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});
