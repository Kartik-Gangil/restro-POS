import type { NextRequest } from "next/server";

import { apiError, apiOk, HttpError } from "@/lib/http-error";
import { findRestaurantByUsername } from "@/repositories/restaurant.repository";
import { getMenu } from "@/services/menu-item.service";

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
    if (!restaurant.serviceDelivery && !restaurant.serviceTakeaway) {
      throw new HttpError(
        403,
        "ORDERING_DISABLED",
        "Online ordering is not enabled for this restaurant.",
      );
    }

    const menu = await getMenu(restaurant.id);
    return apiOk({
      restaurantId: restaurant.id,
      username: restaurant.username ?? username,
      name: restaurant.name,
      menu,
    });
  } catch (err) {
    return apiError(err);
  }
};
