import { describe, expect, it } from "vitest";

import { onboardRestaurantSchema } from "./admin";

describe("onboardRestaurantSchema", () => {
  it("accepts a phone-only owner", () => {
    const r = onboardRestaurantSchema.safeParse({
      name: "Spice Route",
      ownerPhone: "+919876543210",
    });
    expect(r.success).toBe(true);
  });

  it("accepts an email-only owner and treats a blank phone as missing", () => {
    const r = onboardRestaurantSchema.safeParse({
      name: "Spice Route",
      ownerPhone: "",
      ownerEmail: "Owner@Example.com",
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.ownerPhone).toBeUndefined();
      expect(r.data.ownerEmail).toBe("owner@example.com");
    }
  });

  it("asks for a phone or an email when both are missing", () => {
    const r = onboardRestaurantSchema.safeParse({ name: "Spice Route" });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].message).toBe("Enter the owner's phone or email");
    }
  });
});
