import { createRemoteJWKSet, jwtVerify } from "jose";

import { createUser, findUserByPhone } from "@/repositories/user.repository";

export const FB_AUTH_ERROR = "FB_AUTH_ERROR";
export const FB_USER_NOT_FOUND = "FB_USER_NOT_FOUND";

/**
 * Firebase ID tokens are RS256 JWTs signed by Google's securetoken service.
 * We verify them with `jose` directly instead of `firebase-admin`: on Vercel,
 * firebase-admin/auth -> jwks-rsa@4 require()s the ESM-only jose@6, which
 * crashed every server action that imported this module (ERR_REQUIRE_ESM).
 * https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
 */
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

const firebaseProjectId = (): string => {
  const projectId =
    process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error("FIREBASE_PROJECT_ID is not set.");
  }
  return projectId;
};

/**
 * Verify a Firebase ID token from the client and return the verified phone
 * number (E.164). Throws FB_AUTH_ERROR if the token is invalid or has no phone.
 */
export const verifyFirebaseIdToken = async (
  idToken: string,
): Promise<{ phone: string }> => {
  let phone: string | undefined;
  try {
    const projectId = firebaseProjectId();
    const { payload } = await jwtVerify(idToken, FIREBASE_JWKS, {
      algorithms: ["RS256"],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    const authTime = typeof payload.auth_time === "number" ? payload.auth_time : NaN;
    if (!payload.sub || !(authTime <= Date.now() / 1000 + 60)) {
      throw new Error("invalid sub/auth_time");
    }
    phone = typeof payload.phone_number === "string" ? payload.phone_number : undefined;
  } catch (error) {
    console.error("[firebase] verifyIdToken failed:", error);
    throw new Error(FB_AUTH_ERROR);
  }
  if (!phone) {
    throw new Error(FB_AUTH_ERROR);
  }
  return { phone };
};

/**
 * Find an existing user by phone, or create a new one.
 * Returns the user id.
 */
export const findOrCreateUserByPhone = async (
  phone: string,
): Promise<string> => {
  let user = await findUserByPhone(phone);
  if (!user) {
    user = await createUser({
      phone,
      role: "MANAGER",
      isActive: true,
    });
  }
  if (user.deletedAt || user.suspendedAt || !user.isActive) {
    throw new Error(FB_USER_NOT_FOUND);
  }
  return user.id;
};
