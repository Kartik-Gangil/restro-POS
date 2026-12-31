import type { Customer } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const findCustomerById = (id: string): Promise<Customer | null> =>
  prisma.customer.findFirst({ where: { id, deletedAt: null } });

export const findCustomerByPhone = (phone: string): Promise<Customer | null> =>
  prisma.customer.findFirst({ where: { phone, deletedAt: null } });

export const upsertCustomerByPhone = (phone: string): Promise<Customer> =>
  prisma.customer.upsert({
    where: { phone },
    create: { phone, phoneVerifiedAt: new Date() },
    update: { phoneVerifiedAt: new Date(), deletedAt: null, isActive: true },
  });

export const updateCustomerProfile = (
  id: string,
  data: { name?: string; email?: string | null },
): Promise<Customer> =>
  prisma.customer.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
    },
  });
