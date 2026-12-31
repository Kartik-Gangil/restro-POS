import { HttpError } from "@/lib/http-error";
import { withScopedAuthGetRoute } from "@/lib/scoped-api";
import { findDeliveryPartnerById } from "@/repositories/delivery-partner.repository";

export const GET = withScopedAuthGetRoute("rider", async (auth) => {
  const partner = await findDeliveryPartnerById(auth.subjectId);
  if (!partner) {
    throw new HttpError(404, "NOT_FOUND", "Delivery partner not found.");
  }
  return { partner };
});
