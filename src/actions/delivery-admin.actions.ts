"use server";

import { withManagerValidation } from "@/actions/helpers";
import {
  assignDeliveryPartnerSchema,
  createDeliveryPartnerSchema,
  deliverySettingsSchema,
  updateDeliveryPartnerSchema,
} from "@/lib/validators/delivery-admin";
import {
  assignDeliveryPartner,
  createDeliveryPartner,
  updateDeliveryPartner,
  updateDeliverySettings,
} from "@/services/delivery-admin.service";

export const createDeliveryPartnerAction = withManagerValidation(
  createDeliveryPartnerSchema,
  (data, ctx) => createDeliveryPartner(ctx.restaurantId, data),
);

export const updateDeliveryPartnerAction = withManagerValidation(
  updateDeliveryPartnerSchema,
  (data, ctx) => updateDeliveryPartner(ctx.restaurantId, data),
);

export const assignDeliveryPartnerAction = withManagerValidation(
  assignDeliveryPartnerSchema,
  (data, ctx) => assignDeliveryPartner(ctx.restaurantId, ctx.userId, data),
);

export const updateDeliverySettingsAction = withManagerValidation(
  deliverySettingsSchema,
  (data, ctx) => updateDeliverySettings(ctx.restaurantId, data),
);
