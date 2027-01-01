import { z } from "zod";

import { emailSchema, idSchema, nameSchema, phoneSchema } from "@/lib/validators/shared";

/** Treat empty form inputs as omitted. */
const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const restaurantMemberRoleSchema = z.enum(["MANAGER", "ADMIN"]);
export type RestaurantMemberRole = z.infer<typeof restaurantMemberRoleSchema>;

export const enrollMemberSchema = z
  .object({
    restaurantId: idSchema,
    phone: z.preprocess(blankToUndefined, phoneSchema.optional()),
    email: z.preprocess(blankToUndefined, emailSchema.optional()),
    name: z.preprocess(blankToUndefined, nameSchema.optional()),
    role: restaurantMemberRoleSchema.default("MANAGER"),
  })
  .refine((data) => Boolean(data.phone || data.email), {
    message: "Enter a phone number or email address",
    path: ["phone"],
  });
export type EnrollMemberInput = z.infer<typeof enrollMemberSchema>;

export const updateMemberRoleSchema = z.object({
  restaurantId: idSchema,
  userId: idSchema,
  role: restaurantMemberRoleSchema,
});
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

export const removeMemberSchema = z.object({
  restaurantId: idSchema,
  userId: idSchema,
});
export type RemoveMemberInput = z.infer<typeof removeMemberSchema>;
