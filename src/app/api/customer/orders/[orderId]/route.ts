import type { NextRequest } from "next/server";

import { apiError, apiOk, HttpError } from "@/lib/http-error";
import { getMobileAuthOrNull } from "@/lib/mobile-auth-context";
import { getCustomerOrderDetail } from "@/services/customer-order.service";

export const GET = async (
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> },
): Promise<Response> => {
  try {
    const auth = await getMobileAuthOrNull(req);
    if (!auth) {
      throw new HttpError(
        401,
        "UNAUTHORIZED",
        "Missing or invalid bearer token.",
      );
    }
    if (auth.kind !== "customer") {
      throw new HttpError(403, "FORBIDDEN", "Expected customer token.");
    }
    const { orderId } = await context.params;
    const order = await getCustomerOrderDetail(auth.subjectId, orderId);
    return apiOk(order);
  } catch (err) {
    return apiError(err);
  }
};
