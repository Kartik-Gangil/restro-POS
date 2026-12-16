import { generateOtpCode, hashOtpCode } from "@/lib/otp";
import { sendSms } from "@/lib/twilio";
import {
  consumeChallenge,
  countAllRecentChallenges,
  countRecentChallenges,
  createOtpChallenge,
  findLatestActiveChallenge,
  incrementChallengeAttempts,
} from "@/repositories/otp.repository";

export const GUEST_OTP_RATE_LIMITED = "GUEST_OTP_RATE_LIMITED";
export const GUEST_OTP_EXPIRED = "GUEST_OTP_EXPIRED";
export const GUEST_OTP_INVALID = "GUEST_OTP_INVALID";
export const GUEST_OTP_TOO_MANY_ATTEMPTS = "GUEST_OTP_TOO_MANY_ATTEMPTS";

export const GUEST_OTP_BUSY = "GUEST_OTP_BUSY";

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_WINDOW_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Per phone: at most this many codes an hour / a day (stops SMS pumping). */
const MAX_PER_PHONE_PER_HOUR = 5;
const MAX_PER_PHONE_PER_DAY = 10;

/** Platform-wide circuit breaker on codes sent per hour (env-tunable). */
const globalHourlyCap = (): number => {
  const n = Number(process.env.GUEST_OTP_GLOBAL_HOURLY_CAP);
  return Number.isFinite(n) && n > 0 ? n : 300;
};

/**
 * Send a 6-digit code to a guest's phone for the public self-order flow.
 * Unlike the manager OTP, this never looks up (or creates) a user account —
 * any diner can verify a phone to place a table order.
 */
export const requestGuestOtp = async (phone: string): Promise<void> => {
  const recent = await countRecentChallenges(
    phone,
    new Date(Date.now() - RESEND_WINDOW_MS),
  );
  if (recent > 0) {
    throw new Error(GUEST_OTP_RATE_LIMITED);
  }
  const now = Date.now();
  const [lastHour, lastDay, allLastHour] = await Promise.all([
    countRecentChallenges(phone, new Date(now - HOUR_MS)),
    countRecentChallenges(phone, new Date(now - DAY_MS)),
    countAllRecentChallenges(new Date(now - HOUR_MS)),
  ]);
  if (lastHour >= MAX_PER_PHONE_PER_HOUR || lastDay >= MAX_PER_PHONE_PER_DAY) {
    throw new Error(GUEST_OTP_RATE_LIMITED);
  }
  if (allLastHour >= globalHourlyCap()) {
    throw new Error(GUEST_OTP_BUSY);
  }

  const code = generateOtpCode();
  await createOtpChallenge({
    phone,
    codeHash: hashOtpCode(code),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  await sendSms(
    phone,
    `Your ElitaleRestro order verification code is ${code}. It expires in 5 minutes.`,
  );
};

/** Verify a guest's OTP. Resolves on success; throws a domain error otherwise. */
export const verifyGuestOtp = async (
  phone: string,
  code: string,
): Promise<void> => {
  const challenge = await findLatestActiveChallenge(phone, new Date());
  if (!challenge) {
    throw new Error(GUEST_OTP_EXPIRED);
  }
  if (challenge.attempts >= MAX_ATTEMPTS) {
    throw new Error(GUEST_OTP_TOO_MANY_ATTEMPTS);
  }
  if (hashOtpCode(code) !== challenge.codeHash) {
    await incrementChallengeAttempts(challenge.id);
    throw new Error(GUEST_OTP_INVALID);
  }
  await consumeChallenge(challenge.id);
};
