import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import { addSupplier, listSuppliers } from "@/services/supplier.service";

export async function GET() {
  const ctx = await getManagerContextOrNull();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ suppliers: await listSuppliers(ctx.restaurantId) });
}

export async function POST(req: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json()) as {
    name?: string;
    phone?: string | null;
    email?: string | null;
    gstin?: string | null;
    address?: string | null;
    notes?: string | null;
  };
  if (!body.name || !body.name.trim()) {
    return NextResponse.json({ error: "Supplier name is required" }, { status: 400 });
  }
  try {
    const supplier = await addSupplier(ctx.restaurantId, {
      name: body.name,
      phone: body.phone,
      email: body.email,
      gstin: body.gstin,
      address: body.address,
      notes: body.notes,
    });
    return NextResponse.json({ supplier }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create supplier";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
