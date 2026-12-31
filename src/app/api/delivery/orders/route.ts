import { withScopedAuthGetRoute } from "@/lib/scoped-api";
import { listOrderDeliveriesForRider } from "@/repositories/order-delivery.repository";

export const GET = withScopedAuthGetRoute("rider", async (auth, req) => {
  const scopeParam = new URL(req.url).searchParams.get("scope");
  const scope = scopeParam === "completed" ? "completed" : "active";
  const deliveries = await listOrderDeliveriesForRider(auth.subjectId, scope);
  return { deliveries };
});
