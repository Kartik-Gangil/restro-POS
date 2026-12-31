import type { NextRequest } from "next/server";

import { apiError, apiOk, HttpError } from "@/lib/http-error";
import { findRestaurantByUsername } from "@/repositories/restaurant.repository";

const numOrNull = (v: unknown): number | null =>
  v === null || v === undefined ? null : Number(v);

export const GET = async (
  _req: NextRequest,
  context: { params: Promise<{ username: string }> },
): Promise<Response> => {
  try {
    const { username } = await context.params;
    const restaurant = await findRestaurantByUsername(username);
    if (!restaurant || restaurant.deletedAt || !restaurant.isActive) {
      throw new HttpError(404, "RESTAURANT_NOT_FOUND", "Restaurant not found.");
    }

    return apiOk({
      id: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      username: restaurant.username,
      tagline: restaurant.tagline,
      brandColor: restaurant.brandColor,
      logoUrl: restaurant.logoUrl,
      coverUrl: restaurant.coverUrl,
      phone: restaurant.phone,
      addressLine1: restaurant.addressLine1,
      addressLine2: restaurant.addressLine2,
      city: restaurant.city,
      state: restaurant.state,
      postalCode: restaurant.postalCode,
      latitude: restaurant.latitude,
      longitude: restaurant.longitude,
      cuisines: restaurant.cuisines,
      businessHours: restaurant.businessHours,
      serviceDineIn: restaurant.serviceDineIn,
      serviceTakeaway: restaurant.serviceTakeaway,
      serviceDelivery: restaurant.serviceDelivery,
      deliveryFeeFlat: numOrNull(restaurant.deliveryFeeFlat),
      minDeliveryOrder: numOrNull(restaurant.minDeliveryOrder),
      deliveryRadiusKm: numOrNull(restaurant.deliveryRadiusKm),
      pricesTaxInclusive: restaurant.pricesTaxInclusive,
    });
  } catch (err) {
    return apiError(err);
  }
};
