import { findFirstRestaurantByMember } from "@/repositories/restaurant-member.repository";
import { findFirstRestaurantByOwner } from "@/repositories/restaurant.repository";

import { getCurrentUserId } from "./auth-helpers";

export interface ManagerContext {
  readonly userId: string;
  readonly restaurantId: string;
}

/**
 * Resolve the signed-in user and their active restaurant.
 * Checks direct ownership first, then RestaurantMember enrollment.
 */
export const getManagerContextOrNull =
  async (): Promise<ManagerContext | null> => {
    const userId = await getCurrentUserId();
    if (!userId) {
      return null;
    }
    const owned = await findFirstRestaurantByOwner(userId);
    if (owned) {
      return { userId, restaurantId: owned.id };
    }
    const memberRestaurant = await findFirstRestaurantByMember(userId);
    if (!memberRestaurant) {
      return null;
    }
    return { userId, restaurantId: memberRestaurant.id };
  };
