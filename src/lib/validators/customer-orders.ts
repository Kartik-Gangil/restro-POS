import { z } from "zod";

export const customerOrderLineSchema = z.object({
  menuItemId: z.string().trim().min(1),
  variantId: z.string().trim().min(1).optional(),
  modifierIds: z.array(z.string().trim().min(1)).max(20).default([]),
  quantity: z.number().int().min(1).max(50),
  lineNote: z.string().trim().max(240).optional(),
});
export type CustomerOrderLineInput = z.infer<typeof customerOrderLineSchema>;

export const customerOrderQuoteSchema = z.object({
  restaurantId: z.string().trim().min(1),
  orderType: z.enum(["TAKEAWAY", "DELIVERY"]).default("DELIVERY"),
  items: z.array(customerOrderLineSchema).min(1).max(50),
});
export type CustomerOrderQuoteInput = z.infer<typeof customerOrderQuoteSchema>;

export const customerCreateOrderSchema = customerOrderQuoteSchema.extend({
  idempotencyKey: z.string().trim().min(8).max(120),
  addressId: z.string().trim().min(1).optional(),
  paymentMethod: z.enum(["ONLINE", "COD"]).default("COD"),
  note: z.string().trim().max(500).optional(),
});
export type CustomerCreateOrderInput = z.infer<
  typeof customerCreateOrderSchema
>;
