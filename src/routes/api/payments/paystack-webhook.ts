import { createFileRoute } from "@tanstack/react-router";

import {
  getPaymentRecord,
  markOrderPaidInCloud,
  savePaymentRecord,
  verifyPaystackWebhookSignature,
} from "@/lib/payments.server";

export const Route = createFileRoute("/api/payments/paystack-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawBody = await request.text();
        const sig = request.headers.get("x-paystack-signature");

        if (!verifyPaystackWebhookSignature(rawBody, sig)) {
          return Response.json({ ok: false, error: "Invalid Paystack HMAC-SHA512 signature." }, { status: 401 });
        }

        try {
          const payload = JSON.parse(rawBody) as {
            event?: string;
            data?: {
              reference?: string;
              status?: string;
              metadata?: { order_id?: string };
            };
          };

          if (payload.event === "charge.success" && payload.data?.reference) {
            const reference = payload.data.reference;
            const rec = await getPaymentRecord(reference);
            const orderId = payload.data.metadata?.order_id || rec?.orderId || "";

            if (rec) {
              await savePaymentRecord({
                ...rec,
                status: "paid",
                paidAt: new Date().toISOString(),
              });
            }
            if (orderId) {
              await markOrderPaidInCloud(orderId, reference);
            }
          }

          return Response.json({ ok: true });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Webhook processing error";
          return Response.json({ ok: false, error: message }, { status: 400 });
        }
      },
    },
  },
});
