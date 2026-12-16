import { beforeEach, describe, expect, it, vi } from "vitest";

import type { User } from "@/generated/prisma/client";

vi.mock("@/lib/firebase-auth", () => ({
  verifyFirebaseIdToken: vi.fn(),
  findOrCreateUserByPhone: vi.fn(),
}));
vi.mock("@/lib/password", () => ({
  hashPassword: vi.fn((p: string) => `hashed:${p}`),
  verifyPassword: vi.fn((p: string, h: string) => h === `hashed:${p}`),
}));
vi.mock("@/repositories/user.repository", () => ({
  createUser: vi.fn(),
  findUserByEmail: vi.fn(),
  findUserByPhone: vi.fn(),
  resetPinCounters: vi.fn(),
}));

import { createUser, findUserByEmail, findUserByPhone } from "@/repositories/user.repository";
import {
  EMAIL_ALREADY_IN_USE,
  FB_AUTH_ERROR,
  INVALID_EMAIL_CREDENTIALS,
  OTP_USER_NOT_FOUND,
  loginWithEmail,
  signupWithEmail,
  startLogin,
  verifyFirebase,
} from "./auth.service";

const PHONE = "+919876543210";

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: "usr_1",
  phone: PHONE,
  phoneVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
  email: null,
  emailVerifiedAt: null,
  name: null,
  role: "MANAGER",
  isActive: true,
  suspendedAt: null,
  deletedAt: null,
  passwordHash: null,
  passwordUpdatedAt: null,
  pinHash: null,
  pinUpdatedAt: null,
  pinFailedAttempts: 0,
  pinLockedUntil: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  ...overrides,
});

const firebaseAuthModule = await import("@/lib/firebase-auth");

describe("verifyFirebase", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("verifies the Firebase ID token and returns the user id", async () => {
    vi.mocked(firebaseAuthModule.verifyFirebaseIdToken).mockResolvedValue({
      phone: PHONE,
    });
    vi.mocked(firebaseAuthModule.findOrCreateUserByPhone).mockResolvedValue(
      "usr_1",
    );

    const userId = await verifyFirebase("fake-id-token");

    expect(userId).toBe("usr_1");
  });

  it("creates a new user when the phone is not yet registered", async () => {
    vi.mocked(firebaseAuthModule.verifyFirebaseIdToken).mockResolvedValue({
      phone: "+919999999999",
    });
    vi.mocked(firebaseAuthModule.findOrCreateUserByPhone).mockResolvedValue(
      "usr_new",
    );

    const userId = await verifyFirebase("fake-id-token");

    expect(userId).toBe("usr_new");
  });

  it("surfaces Firebase auth errors", async () => {
    vi.mocked(firebaseAuthModule.verifyFirebaseIdToken).mockRejectedValue(
      new Error("Invalid ID token"),
    );

    await expect(verifyFirebase("bad-token")).rejects.toThrow(FB_AUTH_ERROR);
  });
});

describe("startLogin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("routes to PIN when the phone has a usable pin (not locked)", async () => {
    vi.mocked(findUserByPhone).mockResolvedValue(
      makeUser({ pinHash: "scrypt$aa$bb" }),
    );

    expect(await startLogin(PHONE)).toBe("pin");
  });

  it("routes to OTP when no pin is set", async () => {
    vi.mocked(findUserByPhone).mockResolvedValue(makeUser());

    expect(await startLogin(PHONE)).toBe("otp");
  });

  it("routes to OTP when the pin is locked", async () => {
    vi.mocked(findUserByPhone).mockResolvedValue(
      makeUser({
        pinHash: "scrypt$aa$bb",
        pinLockedUntil: new Date(Date.now() + 60_000),
      }),
    );

    expect(await startLogin(PHONE)).toBe("otp");
  });

  it("routes to OTP for an unregistered phone (account will be created)", async () => {
    vi.mocked(findUserByPhone).mockResolvedValue(null);

    expect(await startLogin(PHONE)).toBe("otp");
  });

  it("rejects a suspended user", async () => {
    vi.mocked(findUserByPhone).mockResolvedValue(
      makeUser({ suspendedAt: new Date() }),
    );

    await expect(startLogin(PHONE)).rejects.toThrow(OTP_USER_NOT_FOUND);
  });

  it("rejects an inactive user", async () => {
    vi.mocked(findUserByPhone).mockResolvedValue(
      makeUser({ isActive: false }),
    );

    await expect(startLogin(PHONE)).rejects.toThrow(OTP_USER_NOT_FOUND);
  });
});

describe("signupWithEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a new manager user with hashed password when email is unused", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(null);
    vi.mocked(createUser).mockResolvedValue(
      makeUser({ id: "usr_email_1", phone: null, email: "asha@spice.test" }),
    );

    const userId = await signupWithEmail({
      email: "asha@spice.test",
      password: "Password123",
      name: "Asha",
    });

    expect(userId).toBe("usr_email_1");
    expect(createUser).toHaveBeenCalledWith({
      email: "asha@spice.test",
      passwordHash: "hashed:Password123",
      passwordUpdatedAt: expect.any(Date),
      name: "Asha",
      role: "MANAGER",
      isActive: true,
    });
  });

  it("rejects signup when email is already registered", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(
      makeUser({ email: "asha@spice.test" }),
    );

    await expect(
      signupWithEmail({
        email: "asha@spice.test",
        password: "Password123",
      }),
    ).rejects.toThrow(EMAIL_ALREADY_IN_USE);
    expect(createUser).not.toHaveBeenCalled();
  });
});

describe("loginWithEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns user id when email and password match", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(
      makeUser({
        id: "usr_email_1",
        phone: null,
        email: "asha@spice.test",
        passwordHash: "hashed:Password123",
      }),
    );

    const userId = await loginWithEmail({
      email: "asha@spice.test",
      password: "Password123",
    });

    expect(userId).toBe("usr_email_1");
  });

  it("rejects unknown email, missing passwordHash, or wrong password", async () => {
    vi.mocked(findUserByEmail).mockResolvedValueOnce(null);
    await expect(
      loginWithEmail({ email: "missing@spice.test", password: "Password123" }),
    ).rejects.toThrow(INVALID_EMAIL_CREDENTIALS);

    vi.mocked(findUserByEmail).mockResolvedValueOnce(
      makeUser({ email: "asha@spice.test", passwordHash: null }),
    );
    await expect(
      loginWithEmail({ email: "asha@spice.test", password: "Password123" }),
    ).rejects.toThrow(INVALID_EMAIL_CREDENTIALS);

    vi.mocked(findUserByEmail).mockResolvedValueOnce(
      makeUser({
        email: "asha@spice.test",
        passwordHash: "hashed:Password123",
      }),
    );
    await expect(
      loginWithEmail({ email: "asha@spice.test", password: "WrongPassword" }),
    ).rejects.toThrow(INVALID_EMAIL_CREDENTIALS);
  });

  it("rejects suspended, deleted, or inactive users", async () => {
    vi.mocked(findUserByEmail).mockResolvedValueOnce(
      makeUser({
        email: "asha@spice.test",
        passwordHash: "hashed:Password123",
        suspendedAt: new Date(),
      }),
    );
    await expect(
      loginWithEmail({ email: "asha@spice.test", password: "Password123" }),
    ).rejects.toThrow(INVALID_EMAIL_CREDENTIALS);

    vi.mocked(findUserByEmail).mockResolvedValueOnce(
      makeUser({
        email: "asha@spice.test",
        passwordHash: "hashed:Password123",
        deletedAt: new Date(),
      }),
    );
    await expect(
      loginWithEmail({ email: "asha@spice.test", password: "Password123" }),
    ).rejects.toThrow(INVALID_EMAIL_CREDENTIALS);

    vi.mocked(findUserByEmail).mockResolvedValueOnce(
      makeUser({
        email: "asha@spice.test",
        passwordHash: "hashed:Password123",
        isActive: false,
      }),
    );
    await expect(
      loginWithEmail({ email: "asha@spice.test", password: "Password123" }),
    ).rejects.toThrow(INVALID_EMAIL_CREDENTIALS);
  });
});
