import type { User } from "@/generated/prisma/client";
import { verifyFirebaseIdToken, findOrCreateUserByPhone } from "@/lib/firebase-auth";
import { sendPasswordResetEmail } from "@/lib/email";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  createPasswordResetToken,
  peekPasswordResetUserId,
  verifyPasswordResetToken,
} from "@/lib/password-reset";
import type { EmailLoginInput, EmailSignupInput } from "@/lib/validators/auth";
import {
  createUser,
  findUserByEmail,
  findUserById,
  findUserByPhone,
  updateUser,
} from "@/repositories/user.repository";

export const OTP_USER_NOT_FOUND = "OTP_USER_NOT_FOUND";
export const FB_AUTH_ERROR = "FB_AUTH_ERROR";
export const EMAIL_ALREADY_IN_USE = "EMAIL_ALREADY_IN_USE";
export const INVALID_EMAIL_CREDENTIALS = "INVALID_EMAIL_CREDENTIALS";

// Used to keep timing uniform when an email is missing or has no passwordHash.
const DUMMY_PASSWORD_HASH =
  "scrypt$00000000000000000000000000000000$" + "00".repeat(64);

/**
 * Resolve a user by phone for login routing.
 * Returns the user if found and active; returns null if the phone isn't
 * registered yet (Firebase will create the account on OTP verification).
 * Throws for suspended/deleted/inactive users.
 */
const findEligibleUser = async (phone: string): Promise<User | null> => {
  const user = await findUserByPhone(phone);
  if (!user) {
    return null;
  }
  if (user.deletedAt || user.suspendedAt || !user.isActive) {
    throw new Error(OTP_USER_NOT_FOUND);
  }
  return user;
};

/**
 * Verify a Firebase ID token and return the user's id.
 * If the phone isn't registered yet, a new User is created.
 */
export const verifyFirebase = async (idToken: string): Promise<string> => {
  try {
    const { phone } = await verifyFirebaseIdToken(idToken);
    return findOrCreateUserByPhone(phone);
  } catch {
    throw new Error(FB_AUTH_ERROR);
  }
};

/**
 * Decide the login method after the phone step.
 * - If the user exists with a usable PIN (set and not locked out) → "pin".
 * - Otherwise (new user or no PIN) → "otp" (Firebase handles SMS and account creation).
 * Throws if the phone belongs to a suspended/deleted/inactive user.
 */
export const startLogin = async (phone: string): Promise<"pin" | "otp"> => {
  const user = await findEligibleUser(phone);
  if (!user) {
    return "otp";
  }
  const locked = user.pinLockedUntil
    ? user.pinLockedUntil.getTime() > Date.now()
    : false;
  if (user.pinHash && !locked) {
    return "pin";
  }
  return "otp";
};

/**
 * Register a new manager account with email + password (without requiring a
 * phone number). Fails if the email is already registered.
 */
export const signupWithEmail = async (
  input: EmailSignupInput,
): Promise<string> => {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new Error(EMAIL_ALREADY_IN_USE);
  }

  const user = await createUser({
    email: input.email,
    passwordHash: hashPassword(input.password),
    passwordUpdatedAt: new Date(),
    name: input.name ?? null,
    role: "MANAGER",
    isActive: true,
  });

  return user.id;
};

/**
 * Verify an email + password against an active manager account and return the
 * user id. Always throws INVALID_EMAIL_CREDENTIALS on mismatch or ineligible
 * accounts so login doesn't leak whether an email exists.
 */
export const loginWithEmail = async (
  input: EmailLoginInput,
): Promise<string> => {
  const user = await findUserByEmail(input.email);
  const hash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
  const valid = verifyPassword(input.password, hash);

  if (
    !user ||
    !user.passwordHash ||
    user.deletedAt ||
    user.suspendedAt ||
    !user.isActive ||
    !valid
  ) {
    throw new Error(INVALID_EMAIL_CREDENTIALS);
  }

  return user.id;
};

export const INVALID_RESET_TOKEN = "INVALID_RESET_TOKEN";

/**
 * Request a password reset link for an active email+password account.
 * Always resolves without leaking whether the email exists.
 */
export const requestPasswordReset = async (
  email: string,
  origin: string,
): Promise<void> => {
  const user = await findUserByEmail(email);
  if (
    !user ||
    !user.passwordHash ||
    user.deletedAt ||
    user.suspendedAt ||
    !user.isActive
  ) {
    return;
  }

  const token = createPasswordResetToken(user.id, user.passwordHash);
  const resetUrl = `${origin.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
  await sendPasswordResetEmail({
    to: email,
    resetUrl,
    name: user.name,
  });
};

/**
 * Verify a self-invalidating reset token and replace the user's password hash.
 * Throws INVALID_RESET_TOKEN on missing, expired, reused, or tampered tokens.
 */
export const resetPasswordWithToken = async (
  token: string,
  newPassword: string,
): Promise<void> => {
  const userId = peekPasswordResetUserId(token);
  if (!userId) {
    throw new Error(INVALID_RESET_TOKEN);
  }

  const user = await findUserById(userId);
  if (
    !user ||
    !user.passwordHash ||
    user.deletedAt ||
    user.suspendedAt ||
    !user.isActive
  ) {
    throw new Error(INVALID_RESET_TOKEN);
  }

  const verified = verifyPasswordResetToken(token, user.passwordHash);
  if (!verified) {
    throw new Error(INVALID_RESET_TOKEN);
  }

  await updateUser(user.id, {
    passwordHash: hashPassword(newPassword),
    passwordUpdatedAt: new Date(),
  });
};
