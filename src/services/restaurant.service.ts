import type {
  OnboardRestaurantInput,
  RestaurantListQuery,
} from "@/lib/validators/admin";
import {
  createRestaurant,
  findRestaurantBySlug,
  findRestaurantByUsername,
  findRestaurantsPaginated,
  type AdminRestaurantRow,
} from "@/repositories/restaurant.repository";
import {
  createUser,
  findUserByEmail,
  findUserByPhone,
} from "@/repositories/user.repository";
import { generateUsername } from "@/lib/username";
import { upsertRestaurantMember } from "@/repositories/restaurant-member.repository";
import type { Paginated } from "@/types";
import type { RestaurantListItemDTO } from "@/types/admin";

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const uniqueSlug = async (name: string): Promise<string> => {
  const base = slugify(name) || "restaurant";
  let slug = base;
  let attempt = 1;
  while (await findRestaurantBySlug(slug)) {
    attempt += 1;
    slug = `${base}-${attempt}`;
  }
  return slug;
};

/** Allocate a fresh, unused 7-character restaurant username. */
export const generateUniqueUsername = async (): Promise<string> => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = generateUsername();
    if (!(await findRestaurantByUsername(candidate))) {
      return candidate;
    }
  }
  throw new Error("USERNAME_GENERATION_FAILED");
};

const mapRestaurant = (row: AdminRestaurantRow): RestaurantListItemDTO => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  city: row.city,
  country: row.country,
  isActive: row.isActive,
  ownerName: row.owner.name,
  ownerPhone: row.owner.phone,
  onboardedAt: row.onboardedAt.toISOString(),
});

/**
 * Onboard a restaurant: reuse the owner by phone (or create the manager
 * account), then create the restaurant with a unique slug.
 */
export const OWNER_MISMATCH = "OWNER_MISMATCH";
export const OWNER_REQUIRED = "OWNER_REQUIRED";

/**
 * Find the owner by phone and/or email (reusing an existing manager), or
 * create one. If the phone and the email belong to two different accounts we
 * refuse rather than guess which one should own the restaurant.
 */
const resolveOwner = async (input: OnboardRestaurantInput) => {
  const { ownerPhone, ownerEmail } = input;
  if (!ownerPhone && !ownerEmail) {
    throw new Error(OWNER_REQUIRED);
  }
  const byPhone = ownerPhone ? await findUserByPhone(ownerPhone) : null;
  const byEmail = ownerEmail ? await findUserByEmail(ownerEmail) : null;
  if (byPhone && byEmail && byPhone.id !== byEmail.id) {
    throw new Error(OWNER_MISMATCH);
  }
  const existing = byPhone ?? byEmail;
  if (existing) {
    return existing;
  }
  return createUser({
    ...(ownerPhone ? { phone: ownerPhone } : {}),
    ...(ownerEmail ? { email: ownerEmail } : {}),
    name: input.ownerName ?? null,
  });
};

export const onboardRestaurant = async (
  input: OnboardRestaurantInput,
): Promise<RestaurantListItemDTO> => {
  const owner = await resolveOwner(input);

  const slug = await uniqueSlug(input.name);
  const username = await generateUniqueUsername();

  const restaurant = await createRestaurant({
    name: input.name,
    slug,
    username,
    email: input.email ?? null,
    city: input.city ?? null,
    country: input.country,
    timezone: input.timezone ?? null,
    owner: { connect: { id: owner.id } },
  });

  await upsertRestaurantMember({
    restaurantId: restaurant.id,
    userId: owner.id,
    role: "ADMIN",
    addedById: null,
  });

  return {
    id: restaurant.id,
    name: restaurant.name,
    slug: restaurant.slug,
    city: restaurant.city,
    country: restaurant.country,
    isActive: restaurant.isActive,
    ownerName: owner.name,
    ownerPhone: owner.phone,
    onboardedAt: restaurant.onboardedAt.toISOString(),
  };
};

export const listRestaurants = async (
  query: RestaurantListQuery,
): Promise<Paginated<RestaurantListItemDTO>> => {
  const { items, total } = await findRestaurantsPaginated(query);
  return {
    items: items.map(mapRestaurant),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
};
