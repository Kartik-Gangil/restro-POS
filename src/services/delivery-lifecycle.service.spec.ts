import { describe, expect, it } from "vitest";

import { resolveDeliveryTransition } from "./delivery-lifecycle.service";

describe("resolveDeliveryTransition", () => {
  it("allows ASSIGNED -> ACCEPTED on accept", () => {
    const res = resolveDeliveryTransition("ASSIGNED", "accept");
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.rule.to).toBe("ACCEPTED");
  });

  it("allows ACCEPTED -> PICKED_UP -> OUT_FOR_DELIVERY -> DELIVERED", () => {
    expect(resolveDeliveryTransition("ACCEPTED", "pickup").ok).toBe(true);
    expect(
      resolveDeliveryTransition("PICKED_UP", "out-for-delivery").ok,
    ).toBe(true);
    expect(resolveDeliveryTransition("OUT_FOR_DELIVERY", "deliver").ok).toBe(
      true,
    );
  });

  it("rejects out-of-order deliver transition", () => {
    expect(resolveDeliveryTransition("ACCEPTED", "deliver").ok).toBe(false);
  });

  it("allows fail only after pickup", () => {
    expect(resolveDeliveryTransition("ASSIGNED", "fail").ok).toBe(false);
    expect(resolveDeliveryTransition("PICKED_UP", "fail").ok).toBe(true);
    expect(resolveDeliveryTransition("OUT_FOR_DELIVERY", "fail").ok).toBe(true);
  });
});
