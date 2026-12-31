import type { NextRequest } from "next/server";

import { apiError, apiOk, HttpError } from "@/lib/http-error";
import { getMobileAuthOrNull } from "@/lib/mobile-auth-context";
import { findOrderDeliveryByIdForRider } from "@/repositories/order-delivery.repository";

type Ctx = { params: Promise<{ deliveryId: string }> };

export const GET = async (req: NextRequest, ctx: Ctx): Promise<Response> => {
  const auth = await getMobileAuthOrNull(req);
  if (!auth) {
    return apiError(
      new HttpError(401, "UNAUTHORIZED", "Missing or invalid bearer token."),
    );
  }
  if (auth.kind !== "rider") {
    return apiError(new HttpError(403, "FORBIDDEN", "Expected rider token."));
  }
  try {
    const { deliveryId } = await ctx.params;
    const delivery = await findOrderDeliveryByIdForRider(
      deliveryId,
      auth.subjectId,
    );
    if (!delivery) {
      return apiError(new HttpError(404, "NOT_FOUND", "Delivery not found."));
    }
    return apiOk({ delivery });
  } catch (err) {
    return apiError(err);
  }
};
