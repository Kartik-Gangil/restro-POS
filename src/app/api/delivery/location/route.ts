import { withScopedAuthJsonRoute } from "@/lib/scoped-api";
import { riderLocationSchema } from "@/lib/validators/delivery";
import { updateDeliveryPartnerLocation } from "@/repositories/delivery-partner.repository";

export const POST = withScopedAuthJsonRoute(
  "rider",
  riderLocationSchema,
  async (auth, input) => {
    const partner = await updateDeliveryPartnerLocation(
      auth.subjectId,
      input.latitude,
      input.longitude,
    );
    return {
      ok: true,
      lastLocationAt: partner.lastLocationAt,
    };
  },
);
