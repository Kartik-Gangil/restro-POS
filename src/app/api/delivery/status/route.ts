import { HttpError } from "@/lib/http-error";
import { withScopedAuthJsonRoute } from "@/lib/scoped-api";
import { riderAvailabilitySchema } from "@/lib/validators/delivery";
import {
  findDeliveryPartnerById,
  updateDeliveryPartnerStatus,
} from "@/repositories/delivery-partner.repository";
import { countActiveDeliveriesForRider } from "@/repositories/order-delivery.repository";

export const PATCH = withScopedAuthJsonRoute(
  "rider",
  riderAvailabilitySchema,
  async (auth, input) => {
    const partner = await findDeliveryPartnerById(auth.subjectId);
    if (!partner) {
      throw new HttpError(404, "NOT_FOUND", "Delivery partner not found.");
    }
    if (partner.status === "SUSPENDED") {
      throw new HttpError(403, "SUSPENDED", "Rider account is suspended.");
    }
    if (input.status === "OFFLINE") {
      const activeCount = await countActiveDeliveriesForRider(auth.subjectId);
      if (activeCount > 0) {
        throw new HttpError(
          409,
          "ACTIVE_DELIVERY",
          "Complete active deliveries before going offline.",
        );
      }
    }
    const updated = await updateDeliveryPartnerStatus(
      auth.subjectId,
      input.status,
    );
    return { partner: updated };
  },
);
