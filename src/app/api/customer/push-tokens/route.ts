import { withScopedAuthJsonRoute } from "@/lib/scoped-api";
import { customerPushTokenSchema } from "@/lib/validators/customer";
import { upsertPushToken } from "@/repositories/push-token.repository";

export const POST = withScopedAuthJsonRoute(
  "customer",
  customerPushTokenSchema,
  async (auth, input) => {
    await upsertPushToken({
      subjectKind: "customer",
      subjectId: auth.subjectId,
      restaurantId: null,
      ...input,
    });
    return { ok: true };
  },
);
