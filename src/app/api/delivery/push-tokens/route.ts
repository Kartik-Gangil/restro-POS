import { withScopedAuthJsonRoute } from "@/lib/scoped-api";
import { riderPushTokenSchema } from "@/lib/validators/delivery";
import { upsertPushToken } from "@/repositories/push-token.repository";

export const POST = withScopedAuthJsonRoute(
  "rider",
  riderPushTokenSchema,
  async (auth, input) => {
    await upsertPushToken({
      subjectKind: "rider",
      subjectId: auth.subjectId,
      restaurantId: auth.restaurantId,
      ...input,
    });
    return { ok: true };
  },
);
