import { HttpError } from "@/lib/http-error";
import {
  withScopedAuthGetRoute,
  withScopedAuthJsonRoute,
} from "@/lib/scoped-api";
import { customerProfileUpdateSchema } from "@/lib/validators/customer";
import {
  findCustomerById,
  updateCustomerProfile,
} from "@/repositories/customer.repository";

export const GET = withScopedAuthGetRoute("customer", async (auth) => {
  const customer = await findCustomerById(auth.subjectId);
  if (!customer) {
    throw new HttpError(404, "NOT_FOUND", "Customer not found.");
  }
  return { customer };
});

export const PATCH = withScopedAuthJsonRoute(
  "customer",
  customerProfileUpdateSchema,
  async (auth, input) => {
    const customer = await updateCustomerProfile(auth.subjectId, input);
    return { customer };
  },
);
