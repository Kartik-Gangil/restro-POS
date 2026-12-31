import type { NextRequest } from "next/server";
import type { z, ZodError, ZodType } from "zod";

import { apiError, apiOk, HttpError } from "@/lib/http-error";
import { toMobileHttpError } from "@/lib/mobile-api";
import { getMobileAuthOrNull } from "@/lib/mobile-auth-context";
import type { MobileTokenKind, MobileTokenPayload } from "@/lib/mobile-session";

const UNAUTHORIZED = new HttpError(
  401,
  "UNAUTHORIZED",
  "Missing or invalid bearer token.",
);

const fieldErrorsFromZod = (error: ZodError): Record<string, string[]> => {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
};

const requireKind = async (
  req: NextRequest,
  expectedKind: MobileTokenKind,
): Promise<MobileTokenPayload | Response> => {
  const auth = await getMobileAuthOrNull(req);
  if (!auth) return apiError(UNAUTHORIZED);
  if (auth.kind !== expectedKind) {
    return apiError(
      new HttpError(403, "FORBIDDEN", `Expected ${expectedKind} token.`),
    );
  }
  return auth;
};

export const withScopedAuthGetRoute = <TResult>(
  expectedKind: MobileTokenKind,
  handler: (auth: MobileTokenPayload, req: NextRequest) => Promise<TResult>,
) => {
  return async (req: NextRequest): Promise<Response> => {
    const auth = await requireKind(req, expectedKind);
    if (auth instanceof Response) return auth;
    try {
      const result = await handler(auth, req);
      return apiOk(result);
    } catch (err) {
      return apiError(toMobileHttpError(err));
    }
  };
};

export const withScopedAuthJsonRoute = <TSchema extends ZodType, TResult>(
  expectedKind: MobileTokenKind,
  schema: TSchema,
  handler: (
    auth: MobileTokenPayload,
    data: z.infer<TSchema>,
    req: NextRequest,
  ) => Promise<TResult>,
) => {
  return async (req: NextRequest): Promise<Response> => {
    const auth = await requireKind(req, expectedKind);
    if (auth instanceof Response) return auth;
    try {
      const body: unknown = await req.json().catch(() => ({}));
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return apiError(
          new HttpError(
            400,
            "INVALID_INPUT",
            "Validation failed",
            fieldErrorsFromZod(parsed.error),
          ),
        );
      }
      const result = await handler(auth, parsed.data, req);
      return apiOk(result);
    } catch (err) {
      return apiError(toMobileHttpError(err));
    }
  };
};
