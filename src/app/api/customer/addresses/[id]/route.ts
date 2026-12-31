import type { NextRequest } from "next/server";

import { apiError, apiNoContent, apiOk, HttpError } from "@/lib/http-error";
import { getMobileAuthOrNull } from "@/lib/mobile-auth-context";
import { customerAddressUpdateSchema } from "@/lib/validators/customer";
import {
  findCustomerAddressById,
  softDeleteCustomerAddress,
  updateCustomerAddress,
} from "@/repositories/customer-address.repository";

type Ctx = { params: Promise<{ id: string }> };

const requireCustomer = async (req: NextRequest) => {
  const auth = await getMobileAuthOrNull(req);
  if (!auth) {
    return apiError(
      new HttpError(401, "UNAUTHORIZED", "Missing or invalid bearer token."),
    );
  }
  if (auth.kind !== "customer") {
    return apiError(
      new HttpError(403, "FORBIDDEN", "Expected customer token."),
    );
  }
  return auth;
};

export const PATCH = async (req: NextRequest, ctx: Ctx): Promise<Response> => {
  const auth = await requireCustomer(req);
  if (auth instanceof Response) return auth;
  try {
    const { id } = await ctx.params;
    const existing = await findCustomerAddressById(id, auth.subjectId);
    if (!existing) {
      return apiError(new HttpError(404, "NOT_FOUND", "Address not found."));
    }
    const body: unknown = await req.json().catch(() => ({}));
    const parsed = customerAddressUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        new HttpError(400, "INVALID_INPUT", "Validation failed."),
      );
    }
    const address = await updateCustomerAddress(id, auth.subjectId, parsed.data);
    return apiOk({ address });
  } catch (err) {
    return apiError(err);
  }
};

export const DELETE = async (req: NextRequest, ctx: Ctx): Promise<Response> => {
  const auth = await requireCustomer(req);
  if (auth instanceof Response) return auth;
  try {
    const { id } = await ctx.params;
    const existing = await findCustomerAddressById(id, auth.subjectId);
    if (!existing) {
      return apiError(new HttpError(404, "NOT_FOUND", "Address not found."));
    }
    await softDeleteCustomerAddress(id);
    return apiNoContent();
  } catch (err) {
    return apiError(err);
  }
};
