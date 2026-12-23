import { createFileRoute } from "@tanstack/react-router";

import {
  getPaymentRecord,
  markOrderPaidInCloud,
  savePaymentRecord,
  verifyPaystackReference,
} from "@/lib/payments.server";

export const Route = createFileRoute("/api/payments/verify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as { reference?: string; orderId?: string };
          const reference = String(body.reference ?? "").trim();
          if (!reference) {
            return Response.json({ ok: false, error: "Payment reference is required." }, { status: 400 });
          }

          const result = await verifyPaystackReference(reference);
          const rec = await getPaymentRecord(reference);
          const orderId = body.orderId || rec?.orderId || "";

          if (result.verified) {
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

          return Response.json({
            ok: result.verified,
            status: result.status,
            orderId,
            reference,
            amountGhs: result.amountGhs ?? rec?.amountGhs,
            message: result.message,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Payment verification failed.";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});
