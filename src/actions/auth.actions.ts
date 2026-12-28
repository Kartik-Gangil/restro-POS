"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { withValidation } from "@/actions/helpers";
import { getPostLoginPath } from "@/lib/admin-auth";
import { createSession, destroySession } from "@/lib/session";
import {
  emailLoginSchema,
  emailSignupSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyFirebaseSchema,
} from "@/lib/validators/auth";
import {
  loginWithEmail,
  requestPasswordReset,
  resetPasswordWithToken,
  signupWithEmail,
  verifyFirebase,
} from "@/services/auth.service";

export const verifyFirebaseAction = withValidation(
  verifyFirebaseSchema,
  async (data): Promise<{ redirectTo: string }> => {
    const userId = await verifyFirebase(data.idToken);
    await createSession(userId);
    return { redirectTo: await getPostLoginPath(userId) };
  },
);

export const emailSignupAction = withValidation(
  emailSignupSchema,
  async (data): Promise<void> => {
    const userId = await signupWithEmail(data);
    await createSession(userId);
  },
);

export const emailLoginAction = withValidation(
  emailLoginSchema,
  async (data): Promise<{ redirectTo: string }> => {
    const userId = await loginWithEmail(data);
    await createSession(userId);
    return { redirectTo: await getPostLoginPath(userId) };
  },
);

export const logoutAction = async (): Promise<void> => {
  await destroySession();
  redirect("/login");
};

const resolveRequestOrigin = async (): Promise<string> => {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured;
  }
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host");
  const proto = hdrs.get("x-forwarded-proto") ?? "https";
  if (host) {
    return `${proto}://${host}`;
  }
  return "http://localhost:3000";
};

export const requestPasswordResetAction = withValidation(
  forgotPasswordSchema,
  async (data): Promise<void> => {
    const origin = await resolveRequestOrigin();
    await requestPasswordReset(data.email, origin);
  },
);

export const resetPasswordAction = withValidation(
  resetPasswordSchema,
  async (data): Promise<void> => {
    await resetPasswordWithToken(data.token, data.password);
  },
);
