import { createFileRoute } from "@tanstack/react-router";

import {
  initializePaystackMomo,
  normalizeGhanaPhone,
  savePaymentRecord,
  usdToGhs,
  type MomoNetwork,
} from "@/lib/payments.server";

export const Route = createFileRoute("/api/payments/momo-init")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as {
            orderId?: string;
            userId?: string;
            email?: string;
            phone?: string;
            network?: MomoNetwork;
            amountUsd?: number;
            mode?: "paystack_momo" | "direct_momo";
            momoTxId?: string;
            productIds?: string[];
            origin?: string;
          };

          const orderId = String(body.orderId ?? "").trim();
          const email = String(body.email ?? "").trim();
          const normalized = normalizeGhanaPhone(String(body.phone ?? ""));
          const network: MomoNetwork =
            body.network === "Telecel" || body.network === "AT" ? body.network : "MTN";
          const amountUsd = Number(body.amountUsd ?? 0);
          const mode = body.mode === "direct_momo" ? "direct_momo" : "paystack_momo";

          if (!orderId || !email || !normalized || amountUsd <= 0) {
            return Response.json(
              { ok: false, error: "Provide a valid email, Ghana Mobile Money phone number, and cart total." },
              { status: 400 },
            );
          }

          const amountGhs = usdToGhs(amountUsd);
          const reference = `ADP-${orderId}-${Date.now().toString(36).toUpperCase()}`;

          if (mode === "direct_momo") {
            const txId = String(body.momoTxId ?? "").trim();
            if (txId.length < 4) {
              return Response.json(
                { ok: false, error: "Enter the Mobile Money Transaction ID from your SMS receipt." },
                { status: 400 },
              );
            }

            await savePaymentRecord({
              reference,
              orderId,
              userId: body.userId,
              email,
              phone: normalized.e164,
              network,
              provider: "direct_momo",
              amountUsd,
              amountGhs,
              status: "pending_verification",
              momoTxId: txId,
              productIds: Array.isArray(body.productIds) ? body.productIds : [],
            });

            return Response.json({
              ok: true,
              mode: "direct_momo",
              reference,
              amountGhs,
              status: "pending_verification",
              message: "Direct MoMo receipt submitted! Downloads unlock as soon as the seller confirms your Transaction ID.",
            });
          }

          const origin = body.origin || new URL(request.url).origin;
          const callbackUrl = `${origin}/order/${encodeURIComponent(orderId)}?ref=${encodeURIComponent(reference)}`;

          const init = await initializePaystackMomo({
            reference,
            email,
            amountGhs,
            phoneLocal: normalized.local,
            network,
            callbackUrl,
            orderId,
          });

          await savePaymentRecord({
            reference: init.reference,
            orderId,
            userId: body.userId,
            email,
            phone: normalized.e164,
            network,
            provider: init.mode === "live" ? "paystack_momo" : "paystack_test",
            amountUsd,
            amountGhs,
            status: "pending",
            productIds: Array.isArray(body.productIds) ? body.productIds : [],
          });

          return Response.json({
            ok: true,
            mode: init.mode,
            reference: init.reference,
            amountGhs,
            authorizationUrl: init.authorizationUrl,
            displayText: init.displayText,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Could not initialize Mobile Money payment.";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});
