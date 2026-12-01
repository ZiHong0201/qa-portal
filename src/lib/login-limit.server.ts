import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

/**
 * Login throttling, per account.
 *
 * Without it anyone - a classmate, a script, an AI agent in a browser - can
 * keep guessing someone's password for as long as they like. With it, five
 * wrong guesses lock the account for fifteen minutes, which turns "try the
 * thousand most common passwords" into weeks of work.
 *
 * Per account, not per IP address: a whole class on the tuition centre's
 * wifi shares one address, and one student mistyping must not lock out the
 * rest. The cost is that someone who knows a classmate's email can lock them
 * out on purpose - but only for fifteen minutes at a time, and a password
 * reset (or the admin setting a new password) lifts the lock straight away.
 *
 * Kept in the database rather than in memory because Vercel runs many copies
 * of the server at once, and a count kept in one of them means nothing to
 * the others.
 */
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_LOCK_MINUTES = 15;
/** Attempts further apart than this start the count again. */
const ATTEMPT_WINDOW_MINUTES = 15;

/** What clears the counter and lifts any lock - spread into a user update. */
export const loginLimitCleared = {
  loginAttempts: 0,
  loginAttemptAt: null,
  loginLockedUntil: null,
} as const;

type Account = { id: string; passwordHash: string; loginLockedUntil: Date | null };

/**
 * Checks a password against the account, counting the attempt.
 *
 * The attempt is counted before the password is checked, with an atomic
 * increment, so a burst of requests sent all at once cannot each read
 * "0 attempts so far" and slip past the limit together.
 */
export async function checkPasswordThrottled(user: Account, password: string): Promise<boolean> {
  const now = new Date();
  if (user.loginLockedUntil && user.loginLockedUntil > now) return false;

  // A quiet spell starts the count again, so a password mistyped once a week
  // never adds up to a lock.
  const windowStart = new Date(now.getTime() - ATTEMPT_WINDOW_MINUTES * 60_000);
  await prisma.user.updateMany({
    where: { id: user.id, OR: [{ loginAttemptAt: null }, { loginAttemptAt: { lt: windowStart } }] },
    data: { loginAttempts: 0 },
  });
  const { loginAttempts } = await prisma.user.update({
    where: { id: user.id },
    data: { loginAttempts: { increment: 1 }, loginAttemptAt: now },
    select: { loginAttempts: true },
  });

  const lock = () =>
    prisma.user.update({
      where: { id: user.id },
      data: { loginAttempts: 0, loginLockedUntil: new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60_000) },
    });

  // Beyond the limit only in a burst: the requests before it in the same
  // burst are already using up the allowance, so this one is not checked.
  if (loginAttempts > MAX_LOGIN_ATTEMPTS) {
    await lock();
    return false;
  }

  if (await bcrypt.compare(password, user.passwordHash)) {
    await prisma.user.update({ where: { id: user.id }, data: loginLimitCleared });
    return true;
  }

  if (loginAttempts >= MAX_LOGIN_ATTEMPTS) await lock();
  return false;
}

/** Minutes until this email's account can try again, or null if it is not locked. */
export async function loginLockMinutesLeft(email: string): Promise<number | null> {
  const user = await prisma.user.findUnique({ where: { email }, select: { loginLockedUntil: true } });
  const until = user?.loginLockedUntil;
  if (!until || until <= new Date()) return null;
  return Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60_000));
}
