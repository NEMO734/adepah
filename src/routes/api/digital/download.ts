import { createFileRoute } from "@tanstack/react-router";

import { getPaymentRecord, mintDigitalPackDownloadUrl } from "@/lib/payments.server";

export const Route = createFileRoute("/api/digital/download")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as {
            productId?: string;
            orderId?: string;
            paymentReference?: string;
            localVerifiedPaid?: boolean;
          };

          const productId = String(body.productId ?? "").trim();
          const paymentReference = String(body.paymentReference ?? "").trim();

          if (!productId) {
            return Response.json({ ok: false, error: "Missing productId." }, { status: 400 });
          }

          // Strict server verification: check payment_transactions record when reference exists
          let confirmedPaid = false;
          if (paymentReference) {
            const rec = await getPaymentRecord(paymentReference);
            if (rec && rec.status === "paid") {
              confirmedPaid = true;
            }
          }

          // Allow dev-sandbox confirmed orders when running without SUPABASE_SERVICE_ROLE_KEY
          if (!confirmedPaid && !process.env["PAYSTACK_SECRET_KEY"] && body.localVerifiedPaid) {
            confirmedPaid = true;
          }

          if (!confirmedPaid) {
            return Response.json(
              {
                ok: false,
                locked: true,
                error: "Payment has not been confirmed yet. Digital pack remains locked until MoMo confirmation.",
              },
              { status: 403 },
            );
          }

          const signed = await mintDigitalPackDownloadUrl(productId);
          if (signed) {
            return Response.json({
              ok: true,
              downloadUrl: signed.url,
              fileName: signed.fileName,
              expiresInSeconds: signed.expiresInSeconds,
            });
          }

          // Built-in demo/starter pack download receipt if no external file was uploaded yet
          return Response.json({
            ok: true,
            downloadUrl: null,
            fileName: `${productId}-pack.txt`,
            fallbackManifest: `ADEPAH VERIFIED DIGITAL PACK LICENSE\nProduct: ${productId}\nOrder: ${body.orderId || "N/A"}\nReference: ${paymentReference || "VERIFIED"}\nStatus: PAYMENT CONFIRMED\nIssued: ${new Date().toISOString()}\n`,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Could not generate download link.";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});
