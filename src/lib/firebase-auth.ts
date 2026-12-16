import { getFirebaseAdminAuth } from "@/lib/firebase-admin";
import { createUser, findUserByPhone } from "@/repositories/user.repository";

export const FB_AUTH_ERROR = "FB_AUTH_ERROR";
export const FB_USER_NOT_FOUND = "FB_USER_NOT_FOUND";

/**
 * Verify a Firebase ID token from the client and return the verified phone
 * number (E.164). Throws FB_AUTH_ERROR if the token is invalid or has no phone.
 */
export const verifyFirebaseIdToken = async (
  idToken: string,
): Promise<{ phone: string }> => {
  let phone: string | undefined;
  try {
    const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken);
    phone = decoded.phone_number;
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
