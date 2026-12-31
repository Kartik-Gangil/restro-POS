import type { NextRequest } from "next/server";

import { apiError, apiOk, HttpError } from "@/lib/http-error";
import { deliveryCheckpointBatchSchema } from "@/lib/validators/worker";
import { verifyWorkerRequestSignature } from "@/lib/worker-auth";
import { ingestDeliveryCheckpoints } from "@/services/worker.service";

export const POST = async (req: NextRequest): Promise<Response> => {
  try {
    const rawBody = await req.text();
    verifyWorkerRequestSignature(req.headers, rawBody);

    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      throw new HttpError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = deliveryCheckpointBatchSchema.safeParse(json);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid checkpoint payload.",
      );
    }

    const result = await ingestDeliveryCheckpoints(parsed.data.checkpoints);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
};
