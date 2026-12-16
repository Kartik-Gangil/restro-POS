import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin-auth", () => ({
  getAdminContextOrNull: vi.fn(),
}));
vi.mock("@/lib/manager-auth", () => ({
  getManagerContextOrNull: vi.fn(),
}));
vi.mock("@/lib/staff-auth", () => ({
  getStaffContextOrNull: vi.fn(),
}));
vi.mock("@/services/auth.service", () => ({
  loginWithEmail: vi.fn(),
  signupWithEmail: vi.fn(),
  verifyFirebase: vi.fn(),
}));
vi.mock("@/lib/session", () => ({
  createSession: vi.fn(),
  destroySession: vi.fn(),
  getSession: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

import { createSession, destroySession } from "@/lib/session";
import {
  loginWithEmail,
  signupWithEmail,
  verifyFirebase,
} from "@/services/auth.service";
import {
  emailLoginAction,
  emailSignupAction,
  logoutAction,
  verifyFirebaseAction,
} from "./auth.actions";

const ID_TOKEN = "fake-firebase-id-token";

describe("verifyFirebaseAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("verifies the Firebase ID token and creates a session", async () => {
    vi.mocked(verifyFirebase).mockResolvedValue("usr_1");

    const result = await verifyFirebaseAction({ idToken: ID_TOKEN });

    expect(result.success).toBe(true);
    expect(verifyFirebase).toHaveBeenCalledWith(ID_TOKEN);
    expect(createSession).toHaveBeenCalledWith("usr_1");
  });

  it("rejects a missing id token with field errors", async () => {
    const result = await verifyFirebaseAction({ idToken: "" });

    expect(result.success).toBe(false);
    expect(result.fieldErrors?.idToken).toBeDefined();
    expect(verifyFirebase).not.toHaveBeenCalled();
  });

  it("surfaces a verify failure as an error", async () => {
    vi.mocked(verifyFirebase).mockRejectedValue(new Error("FB_AUTH_ERROR"));

    const result = await verifyFirebaseAction({ idToken: ID_TOKEN });

    expect(result.success).toBe(false);
    expect(result.error).toBe("FB_AUTH_ERROR");
    expect(createSession).not.toHaveBeenCalled();
  });
});

describe("emailSignupAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("signs up with email + password and opens a session", async () => {
    vi.mocked(signupWithEmail).mockResolvedValue("usr_email_1");

    const result = await emailSignupAction({
      name: "  Asha ",
      email: "  Asha@Spice.TEST ",
      password: "Password123",
    });

    expect(result.success).toBe(true);
    expect(signupWithEmail).toHaveBeenCalledWith({
      name: "Asha",
      email: "asha@spice.test",
      password: "Password123",
    });
    expect(createSession).toHaveBeenCalledWith("usr_email_1");
  });

  it("rejects invalid signup fields without calling service", async () => {
    const result = await emailSignupAction({
      email: "bad-email",
      password: "123",
    });

    expect(result.success).toBe(false);
    expect(result.fieldErrors?.email).toBeDefined();
    expect(result.fieldErrors?.password).toBeDefined();
    expect(signupWithEmail).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
  });

  it("surfaces duplicate email error without creating session", async () => {
    vi.mocked(signupWithEmail).mockRejectedValue(
      new Error("EMAIL_ALREADY_IN_USE"),
    );

    const result = await emailSignupAction({
      email: "asha@spice.test",
      password: "Password123",
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe("EMAIL_ALREADY_IN_USE");
    expect(createSession).not.toHaveBeenCalled();
  });
});

describe("emailLoginAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("verifies email + password and opens a session", async () => {
    vi.mocked(loginWithEmail).mockResolvedValue("usr_email_1");

    const result = await emailLoginAction({
      email: "  Asha@Spice.TEST ",
      password: "Password123",
    });

    expect(result.success).toBe(true);
    expect(loginWithEmail).toHaveBeenCalledWith({
      email: "asha@spice.test",
      password: "Password123",
    });
    expect(createSession).toHaveBeenCalledWith("usr_email_1");
  });

  it("surfaces invalid credentials without creating session", async () => {
    vi.mocked(loginWithEmail).mockRejectedValue(
      new Error("INVALID_EMAIL_CREDENTIALS"),
    );

    const result = await emailLoginAction({
      email: "asha@spice.test",
      password: "WrongPassword",
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe("INVALID_EMAIL_CREDENTIALS");
    expect(createSession).not.toHaveBeenCalled();
  });
});

describe("logoutAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("destroys the session and redirects", async () => {
    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT");
    expect(destroySession).toHaveBeenCalled();
  });
});

describe("logoutAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("destroys the session and redirects", async () => {
    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT");
    expect(destroySession).toHaveBeenCalled();
  });
});
