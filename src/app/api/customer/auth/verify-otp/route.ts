import type { NextRequest } from "next/server";

import { verifyFirebaseIdToken } from "@/lib/firebase-auth";
import { apiError, apiOk, HttpError } from "@/lib/http-error";
import {
  issueMobileBearerToken,
  MOBILE_TOKEN_MAX_AGE_SECONDS,
} from "@/lib/mobile-session";
import { customerVerifyOtpSchema } from "@/lib/validators/customer";
import { upsertCustomerByPhone } from "@/repositories/customer.repository";

export const POST = async (req: NextRequest): Promise<Response> => {
  try {
    const body: unknown = await req.json().catch(() => ({}));
    const parsed = customerVerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "INVALID_INPUT", "Invalid Firebase ID token.");
    }

    let phone: string;
    try {
      const verified = await verifyFirebaseIdToken(parsed.data.idToken);
      phone = verified.phone;
    } catch {
      throw new HttpError(
        401,
        "INVALID_OTP_TOKEN",
        "Invalid or expired OTP token.",
      );
    }

    const customer = await upsertCustomerByPhone(phone);
    if (!customer.isActive) {
      throw new HttpError(
        403,
        "CUSTOMER_DISABLED",
        "Customer account is disabled.",
      );
    }

    const accessToken = await issueMobileBearerToken({
      subjectId: customer.id,
      kind: "customer",
      restaurantId: null,
      role: "CUSTOMER",
    });

    return apiOk({
      accessToken,
      expiresIn: MOBILE_TOKEN_MAX_AGE_SECONDS,
      customer: {
        id: customer.id,
        phone: customer.phone,
        name: customer.name,
        email: customer.email,
      },
    });
  } catch (err) {
    return apiError(err);
  }
};
