import { withScopedAuthJsonRoute } from "@/lib/scoped-api";
import { customerOrderQuoteSchema } from "@/lib/validators/customer-orders";
import { quoteCustomerOrder } from "@/services/customer-order.service";

export const POST = withScopedAuthJsonRoute(
  "customer",
  customerOrderQuoteSchema,
  async (_auth, data) => quoteCustomerOrder(data),
);
