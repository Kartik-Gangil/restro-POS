import type { NextRequest } from "next/server";

import { apiError, apiOk, HttpError } from "@/lib/http-error";
import { workerOtpVerifySchema } from "@/lib/validators/worker";
import { verifyWorkerRequestSignature } from "@/lib/worker-auth";
import { verifyDeliveryOtpFallback } from "@/services/worker.service";

type Ctx = { params: Promise<{ deliveryId: string }> };

export const POST = async (req: NextRequest, ctx: Ctx): Promise<Response> => {
  try {
    const rawBody = await req.text();
    verifyWorkerRequestSignature(req.headers, rawBody);

    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      throw new HttpError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = workerOtpVerifySchema.safeParse(json);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid OTP verification payload.",
      );
    }

    const { deliveryId } = await ctx.params;
    const result = await verifyDeliveryOtpFallback(deliveryId, parsed.data);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
};
