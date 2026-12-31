import {
  withScopedAuthGetRoute,
  withScopedAuthJsonRoute,
} from "@/lib/scoped-api";
import { customerAddressCreateSchema } from "@/lib/validators/customer";
import {
  createCustomerAddress,
  listCustomerAddresses,
} from "@/repositories/customer-address.repository";

export const GET = withScopedAuthGetRoute("customer", async (auth) => {
  const addresses = await listCustomerAddresses(auth.subjectId);
  return { addresses };
});

export const POST = withScopedAuthJsonRoute(
  "customer",
  customerAddressCreateSchema,
  async (auth, input) => {
    const address = await createCustomerAddress(auth.subjectId, input);
    return { address };
  },
);
