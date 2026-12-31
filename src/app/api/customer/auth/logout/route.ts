import { apiNoContent } from "@/lib/http-error";
import { withScopedAuthGetRoute } from "@/lib/scoped-api";

export const POST = withScopedAuthGetRoute("customer", async () =>
  apiNoContent(),
);
