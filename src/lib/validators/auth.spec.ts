import { describe, expect, it } from "vitest";

import { emailLoginSchema, emailSignupSchema } from "./auth";

describe("email auth validators", () => {
  it("normalizes email and accepts valid signup payload", () => {
    const parsed = emailSignupSchema.safeParse({
      name: "  Asha Devi ",
      email: "  Asha@Spice.TEST ",
      password: "Password123",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        name: "Asha Devi",
        email: "asha@spice.test",
        password: "Password123",
      });
    }
  });

  it("allows omitting name on signup and drops blank name", () => {
    const parsed = emailSignupSchema.safeParse({
      name: "   ",
      email: "asha@spice.test",
      password: "Password123",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBeUndefined();
    }
  });

  it("rejects invalid email and short passwords on signup", () => {
    expect(
      emailSignupSchema.safeParse({
        email: "not-an-email",
        password: "Password123",
      }).success,
    ).toBe(false);

    expect(
      emailSignupSchema.safeParse({
        email: "asha@spice.test",
        password: "short",
      }).success,
    ).toBe(false);
  });

  it("validates email login payload without enforcing signup min length", () => {
    const parsed = emailLoginSchema.safeParse({
      email: "  ASHA@spice.test ",
      password: "any-nonempty-password",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("asha@spice.test");
    }

    expect(
      emailLoginSchema.safeParse({
        email: "asha@spice.test",
        password: "",
      }).success,
    ).toBe(false);
  });
});
