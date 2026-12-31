import type { CustomerAddress } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface CustomerAddressWriteData {
  label: string;
  recipientName?: string | null;
  recipientPhone?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state?: string | null;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isDefault?: boolean;
}

export const listCustomerAddresses = (
  customerId: string,
): Promise<CustomerAddress[]> =>
  prisma.customerAddress.findMany({
    where: { customerId, deletedAt: null },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });

export const findCustomerAddressById = (
  id: string,
  customerId: string,
): Promise<CustomerAddress | null> =>
  prisma.customerAddress.findFirst({
    where: { id, customerId, deletedAt: null },
  });

export const createCustomerAddress = (
  customerId: string,
  data: CustomerAddressWriteData,
): Promise<CustomerAddress> =>
  prisma.$transaction(async (tx) => {
    if (data.isDefault) {
      await tx.customerAddress.updateMany({
        where: { customerId, deletedAt: null },
        data: { isDefault: false },
      });
    }
    return tx.customerAddress.create({
      data: {
        customerId,
        label: data.label,
        recipientName: data.recipientName ?? null,
        recipientPhone: data.recipientPhone ?? null,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2 ?? null,
        landmark: data.landmark ?? null,
        city: data.city,
        state: data.state ?? null,
        postalCode: data.postalCode ?? null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        isDefault: data.isDefault ?? false,
      },
    });
  });

export const updateCustomerAddress = (
  id: string,
  customerId: string,
  data: Partial<CustomerAddressWriteData>,
): Promise<CustomerAddress> =>
  prisma.$transaction(async (tx) => {
    if (data.isDefault) {
      await tx.customerAddress.updateMany({
        where: { customerId, deletedAt: null, id: { not: id } },
        data: { isDefault: false },
      });
    }
    return tx.customerAddress.update({
      where: { id },
      data,
    });
  });

export const softDeleteCustomerAddress = (
  id: string,
): Promise<CustomerAddress> =>
  prisma.customerAddress.update({
    where: { id },
    data: { deletedAt: new Date(), isDefault: false },
  });
