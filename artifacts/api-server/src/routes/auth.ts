import bcrypt from "bcryptjs";
import { Router, type IRouter, type Request, type Response } from "express";
import { GetCurrentAuthUserResponse } from "@workspace/api-zod";
import { db, usersTable, otpCodesTable } from "@workspace/db";
import { eq, and, gt } from "drizzle-orm";
import {
  clearSession,
  getSessionId,
  createSession,
  deleteSession,
  SESSION_COOKIE,
  SESSION_TTL,
  type SessionData,
} from "../lib/auth";
import { sendOtpEmail, sendPasswordResetEmail } from "../lib/emailService";
import { isAllowedEmailDomain, isValidEmailFormat } from "../lib/allowedEmailDomains";

const router: IRouter = Router();

const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

function setSessionCookie(res: Response, sid: string) {
  res.cookie(SESSION_COOKIE, sid, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL,
  });
}

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function createAndSendOtp(email: string): Promise<void> {
  await db.delete(otpCodesTable).where(eq(otpCodesTable.email, email));
  const code = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  await db.insert(otpCodesTable).values({ email, code, expiresAt });
  await sendOtpEmail(email, code);
}

router.get("/auth/user", (req: Request, res: Response) => {
  res.json(
    GetCurrentAuthUserResponse.parse({
      user: req.isAuthenticated() ? req.user : null,
    }),
  );
});

router.post("/auth/register", async (req: Request, res: Response) => {
  const { email, password, firstName } = req.body as {
    email?: string;
    password?: string;
    firstName?: string;
  };

  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  if (!isValidEmailFormat(email)) {
    res.status(400).json({ error: "Please enter a valid email address" });
    return;
  }

  if (!isAllowedEmailDomain(email)) {
    res.status(400).json({ error: "Invalid email address. Please use a Gmail, Outlook, iCloud, Yahoo, or other major email provider." });
    return;
  }

  if (password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const emailLower = email.toLowerCase().trim();

  const [existing] = await db
    .select({ id: usersTable.id, emailVerified: usersTable.emailVerified })
    .from(usersTable)
    .where(eq(usersTable.email, emailLower));

  if (existing?.emailVerified) {
    res.status(409).json({ error: "An account with this email already exists" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  if (existing) {
    await db.update(usersTable)
      .set({ passwordHash, firstName: firstName?.trim() || undefined, updatedAt: new Date() })
      .where(eq(usersTable.id, existing.id));
  } else {
    await db.insert(usersTable).values({
      email: emailLower,
      passwordHash,
      emailVerified: false,
      firstName: firstName?.trim() || null,
    });
  }

  try {
    await createAndSendOtp(emailLower);
  } catch {
    res.status(500).json({ error: "Failed to send verification email. Check your email address and try again." });
    return;
  }

  res.json({ requiresOtp: true, email: emailLower });
});

router.post("/auth/verify-otp", async (req: Request, res: Response) => {
  const { email, code } = req.body as { email?: string; code?: string };

  if (!email || !code) {
    res.status(400).json({ error: "Email and code are required" });
    return;
  }

  const emailLower = email.toLowerCase().trim();
  const now = new Date();

  const [otp] = await db
    .select()
    .from(otpCodesTable)
    .where(and(
      eq(otpCodesTable.email, emailLower),
      gt(otpCodesTable.expiresAt, now),
    ));

  if (!otp) {
    res.status(400).json({ error: "Code expired or not found. Please request a new one." });
    return;
  }

  if (otp.attempts >= MAX_OTP_ATTEMPTS) {
    await db.delete(otpCodesTable).where(eq(otpCodesTable.id, otp.id));
    res.status(400).json({ error: "Too many incorrect attempts. Please request a new code." });
    return;
  }

  if (otp.code !== code.trim()) {
    await db.update(otpCodesTable)
      .set({ attempts: otp.attempts + 1 })
      .where(eq(otpCodesTable.id, otp.id));
    const remaining = MAX_OTP_ATTEMPTS - otp.attempts - 1;
    res.status(400).json({ error: `Incorrect code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.` });
    return;
  }

  await db.delete(otpCodesTable).where(eq(otpCodesTable.id, otp.id));

  const [user] = await db
    .update(usersTable)
    .set({ emailVerified: true, updatedAt: new Date() })
    .where(eq(usersTable.email, emailLower))
    .returning();

  if (!user) {
    res.status(400).json({ error: "User not found" });
    return;
  }

  const sessionData: SessionData = {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImageUrl: user.profileImageUrl,
    },
  };

  const sid = await createSession(sessionData);
  setSessionCookie(res, sid);
  res.json({ user: sessionData.user });
});

router.post("/auth/resend-otp", async (req: Request, res: Response) => {
  const { email } = req.body as { email?: string };

  if (!email) {
    res.status(400).json({ error: "Email is required" });
    return;
  }

  const emailLower = email.toLowerCase().trim();

  const [user] = await db
    .select({ id: usersTable.id, emailVerified: usersTable.emailVerified })
    .from(usersTable)
    .where(eq(usersTable.email, emailLower));

  if (!user) {
    res.status(400).json({ error: "No account found for this email" });
    return;
  }

  if (user.emailVerified) {
    res.status(400).json({ error: "Email is already verified" });
    return;
  }

  try {
    await createAndSendOtp(emailLower);
  } catch {
    res.status(500).json({ error: "Failed to send email. Please try again." });
    return;
  }

  res.json({ success: true });
});

router.post("/auth/login", async (req: Request, res: Response) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  const emailLower = email.toLowerCase().trim();

  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, emailLower));

  if (!user || !user.passwordHash) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  if (user.banned) {
    res.status(403).json({ error: "Your account has been suspended" });
    return;
  }

  if (!user.emailVerified) {
    try {
      await createAndSendOtp(emailLower);
    } catch {}
    res.status(403).json({ error: "Email not verified", requiresOtp: true, email: emailLower });
    return;
  }

  const sessionData: SessionData = {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImageUrl: user.profileImageUrl,
    },
  };

  const sid = await createSession(sessionData);
  setSessionCookie(res, sid);
  res.json({ user: sessionData.user });
});

router.post("/auth/forgot-password", async (req: Request, res: Response) => {
  const { email } = req.body as { email?: string };

  if (!email) {
    res.status(400).json({ error: "Email is required" });
    return;
  }

  const emailLower = email.toLowerCase().trim();

  const [user] = await db
    .select({ id: usersTable.id, emailVerified: usersTable.emailVerified })
    .from(usersTable)
    .where(eq(usersTable.email, emailLower));

  if (!user || !user.emailVerified) {
    res.json({ success: true });
    return;
  }

  try {
    await db.delete(otpCodesTable).where(eq(otpCodesTable.email, emailLower));
    const code = generateOtp();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    await db.insert(otpCodesTable).values({ email: emailLower, code, expiresAt });
    await sendPasswordResetEmail(emailLower, code);
  } catch {
    res.status(500).json({ error: "Failed to send reset email. Please try again." });
    return;
  }

  res.json({ success: true, email: emailLower });
});

router.post("/auth/reset-password", async (req: Request, res: Response) => {
  const { email, code, newPassword } = req.body as {
    email?: string;
    code?: string;
    newPassword?: string;
  };

  if (!email || !code || !newPassword) {
    res.status(400).json({ error: "Email, code, and new password are required" });
    return;
  }

  if (newPassword.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const emailLower = email.toLowerCase().trim();
  const now = new Date();

  const [otp] = await db
    .select()
    .from(otpCodesTable)
    .where(and(
      eq(otpCodesTable.email, emailLower),
      gt(otpCodesTable.expiresAt, now),
    ));

  if (!otp) {
    res.status(400).json({ error: "Code expired or not found. Please request a new one." });
    return;
  }

  if (otp.attempts >= MAX_OTP_ATTEMPTS) {
    await db.delete(otpCodesTable).where(eq(otpCodesTable.id, otp.id));
    res.status(400).json({ error: "Too many incorrect attempts. Please request a new code." });
    return;
  }

  if (otp.code !== code.trim()) {
    await db.update(otpCodesTable)
      .set({ attempts: otp.attempts + 1 })
      .where(eq(otpCodesTable.id, otp.id));
    const remaining = MAX_OTP_ATTEMPTS - otp.attempts - 1;
    res.status(400).json({ error: `Incorrect code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.` });
    return;
  }

  await db.delete(otpCodesTable).where(eq(otpCodesTable.id, otp.id));

  const passwordHash = await bcrypt.hash(newPassword, 12);

  const [user] = await db
    .update(usersTable)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(usersTable.email, emailLower))
    .returning();

  if (!user) {
    res.status(400).json({ error: "User not found" });
    return;
  }

  const sessionData: SessionData = {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImageUrl: user.profileImageUrl,
    },
  };

  const sid = await createSession(sessionData);
  setSessionCookie(res, sid);
  res.json({ user: sessionData.user });
});

router.post("/auth/logout", async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  await clearSession(res, sid);
  res.json({ success: true });
});

router.get("/logout", async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  await clearSession(res, sid);
  res.redirect("/");
});

router.post("/mobile-auth/logout", async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  if (sid) await deleteSession(sid);
  res.json({ success: true });
});

export default router;
