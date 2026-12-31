import {
  withScopedAuthGetRoute,
  withScopedAuthJsonRoute,
} from "@/lib/scoped-api";
import { customerCreateOrderSchema } from "@/lib/validators/customer-orders";
import {
  getCustomerOrders,
  placeCustomerOrder,
} from "@/services/customer-order.service";

export const GET = withScopedAuthGetRoute("customer", async (auth) => ({
  orders: await getCustomerOrders(auth.subjectId),
}));

export const POST = withScopedAuthJsonRoute(
  "customer",
  customerCreateOrderSchema,
  async (auth, data) => placeCustomerOrder(auth.subjectId, data),
);
