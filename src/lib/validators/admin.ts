import { z } from "zod";

import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "@/lib/constants";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validators/shared";

const pageSchema = z.coerce.number().int().min(1).default(1);
const pageSizeSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(MAX_PAGE_SIZE)
  .default(DEFAULT_PAGE_SIZE);

export const userListQuerySchema = z.object({
  search: z.string().trim().min(1).max(200).optional(),
  role: z.enum(["MANAGER", "ADMIN", "SUPER_ADMIN"]).optional(),
  page: pageSchema,
  pageSize: pageSizeSchema,
});
export type UserListQuery = z.infer<typeof userListQuerySchema>;

export const restaurantListQuerySchema = z.object({
  search: z.string().trim().min(1).max(200).optional(),
  page: pageSchema,
  pageSize: pageSizeSchema,
});
export type RestaurantListQuery = z.infer<typeof restaurantListQuerySchema>;

/** Treat "" from an empty input as "not given". */
const blankToUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

export const onboardRestaurantSchema = z
  .object({
    name: nameSchema,
    // The owner signs in by phone OTP or by email + password, so either works.
    ownerPhone: z.preprocess(blankToUndefined, phoneSchema.optional()),
    ownerEmail: z.preprocess(blankToUndefined, emailSchema.optional()),
    ownerName: nameSchema.optional(),
    email: emailSchema.optional(),
    city: z.string().trim().max(120).optional(),
    country: z.string().trim().length(2).toUpperCase().default("IN"),
    timezone: z.string().trim().max(64).optional(),
  })
  .refine((d) => Boolean(d.ownerPhone || d.ownerEmail), {
    message: "Enter the owner's phone or email",
    path: ["ownerPhone"],
  });
export type OnboardRestaurantInput = z.infer<typeof onboardRestaurantSchema>;
