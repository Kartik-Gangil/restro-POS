import type { NextRequest } from "next/server";

import { verifyFirebaseIdToken } from "@/lib/firebase-auth";
import { apiError, apiOk, HttpError } from "@/lib/http-error";
import {
  issueMobileBearerToken,
  MOBILE_TOKEN_MAX_AGE_SECONDS,
} from "@/lib/mobile-session";
import { riderVerifyOtpSchema } from "@/lib/validators/delivery";
import { findDeliveryPartnerByPhone } from "@/repositories/delivery-partner.repository";

export const POST = async (req: NextRequest): Promise<Response> => {
  try {
    const body: unknown = await req.json().catch(() => ({}));
    const parsed = riderVerifyOtpSchema.safeParse(body);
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

    const partner = await findDeliveryPartnerByPhone(phone);
    if (!partner) {
      throw new HttpError(
        404,
        "RIDER_NOT_FOUND",
        "No delivery partner account found for this phone number.",
      );
    }
    if (!partner.isActive || partner.status === "SUSPENDED") {
      throw new HttpError(
        403,
        "RIDER_DISABLED",
        "Delivery partner account is inactive or suspended.",
      );
    }

    const accessToken = await issueMobileBearerToken({
      subjectId: partner.id,
      kind: "rider",
      restaurantId: partner.restaurantId,
      role: "RIDER",
    });

    return apiOk({
      accessToken,
      expiresIn: MOBILE_TOKEN_MAX_AGE_SECONDS,
      rider: {
        id: partner.id,
        restaurantId: partner.restaurantId,
        phone: partner.phone,
        name: partner.name,
        status: partner.status,
        isVerified: partner.isVerified,
      },
    });
  } catch (err) {
    return apiError(err);
  }
};
