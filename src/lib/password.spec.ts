import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("verifies a correct password round-trip", () => {
    const stored = hashPassword("StrongPass123!");
    expect(verifyPassword("StrongPass123!", stored)).toBe(true);
  });

  it("rejects an incorrect password", () => {
    const stored = hashPassword("StrongPass123!");
    expect(verifyPassword("WrongPass123!", stored)).toBe(false);
  });

  it("uses a unique salt per hash", () => {
    expect(hashPassword("StrongPass123!")).not.toBe(
      hashPassword("StrongPass123!"),
    );
  });

  it("rejects blank or malformed stored values", () => {
    expect(verifyPassword("StrongPass123!", "")).toBe(false);
    expect(verifyPassword("StrongPass123!", "nonsense")).toBe(false);
    expect(verifyPassword("StrongPass123!", "scrypt$abc")).toBe(false);
    expect(verifyPassword("StrongPass123!", "bcrypt$aa$bb")).toBe(false);
  });
});
