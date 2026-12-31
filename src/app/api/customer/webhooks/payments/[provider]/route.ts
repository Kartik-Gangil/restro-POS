import type { NextRequest } from "next/server";

import { apiError, apiOk } from "@/lib/http-error";
import { handlePaymentWebhook } from "@/services/payment-webhook.service";

export const POST = async (
  req: NextRequest,
  context: { params: Promise<{ provider: string }> },
): Promise<Response> => {
  try {
    const { provider } = await context.params;
    const rawBody = await req.text();
    const result = await handlePaymentWebhook({
      providerSlug: provider,
      rawBody,
      headers: req.headers,
    });
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
};
