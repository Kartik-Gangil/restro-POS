import type { NextRequest } from "next/server";

import { apiError, apiOk } from "@/lib/http-error";
import { verifyWorkerRequestSignature } from "@/lib/worker-auth";
import { getDeliveryOtpFallback } from "@/services/worker.service";

type Ctx = { params: Promise<{ deliveryId: string }> };

export const GET = async (req: NextRequest, ctx: Ctx): Promise<Response> => {
  try {
    verifyWorkerRequestSignature(req.headers, "");
    const { deliveryId } = await ctx.params;
    const result = await getDeliveryOtpFallback(deliveryId);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
};
