import * as oidc from "openid-client";
import crypto from "crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  clearSession,
  createSession,
  SESSION_COOKIE,
  SESSION_TTL,
  type SessionData,
} from "../lib/auth";

const router: IRouter = Router();

const GOOGLE_ISSUER = "https://accounts.google.com";
const MICROSOFT_ISSUER = "https://login.microsoftonline.com/common/v2.0";

const COOKIE_TTL = 10 * 60 * 1000;

function getOrigin(req: Request): string {
  if (process.env.REPLIT_DEV_DOMAIN) {
    return `https://${process.env.REPLIT_DEV_DOMAIN}`;
  }
  const proto = (req.headers["x-forwarded-proto"] as string) || "https";
  const host = (req.headers["x-forwarded-host"] as string) || (req.headers["host"] as string) || "localhost";
  return `${proto}://${host}`;
}

function setSessionCookie(res: Response, sid: string) {
  res.cookie(SESSION_COOKIE, sid, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL,
  });
}

function setOAuthCookie(res: Response, name: string, value: string) {
  res.cookie(name, value, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_TTL,
  });
}

async function upsertSocialUser(profile: {
  id: string;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  picture?: string | null;
}) {
  const existing = profile.email
    ? await db.select().from(usersTable).where(eq(usersTable.email, profile.email.toLowerCase()))
    : [];

  if (existing.length > 0) {
    const [user] = await db
      .update(usersTable)
      .set({
        firstName: profile.firstName || existing[0].firstName,
        lastName: profile.lastName || existing[0].lastName,
        profileImageUrl: profile.picture || existing[0].profileImageUrl,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, existing[0].id))
      .returning();
    return user;
  }

  const [user] = await db
    .insert(usersTable)
    .values({
      email: profile.email?.toLowerCase() || null,
      firstName: profile.firstName || null,
      lastName: profile.lastName || null,
      profileImageUrl: profile.picture || null,
    })
    .returning();
  return user;
}

let googleConfig: oidc.Configuration | null = null;
async function getGoogleConfig(): Promise<oidc.Configuration> {
  if (!googleConfig) {
    googleConfig = await oidc.discovery(
      new URL(GOOGLE_ISSUER),
      process.env.GOOGLE_CLIENT_ID!,
      process.env.GOOGLE_CLIENT_SECRET!,
    );
  }
  return googleConfig;
}

let msConfig: oidc.Configuration | null = null;
async function getMicrosoftConfig(): Promise<oidc.Configuration> {
  if (!msConfig) {
    msConfig = await oidc.discovery(
      new URL(MICROSOFT_ISSUER),
      process.env.MICROSOFT_CLIENT_ID!,
      process.env.MICROSOFT_CLIENT_SECRET!,
    );
  }
  return msConfig;
}

router.get("/auth/google", async (req: Request, res: Response) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    res.redirect("/?error=google_not_configured");
    return;
  }
  try {
    const config = await getGoogleConfig();
    const callbackUrl = `${getOrigin(req)}/api/auth/google/callback`;
    const state = crypto.randomBytes(16).toString("hex");
    const nonce = oidc.randomNonce();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);

    const redirectUrl = oidc.buildAuthorizationUrl(config, {
      redirect_uri: callbackUrl,
      scope: "openid email profile",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      state,
      nonce,
    });

    setOAuthCookie(res, "g_verifier", codeVerifier);
    setOAuthCookie(res, "g_state", state);
    setOAuthCookie(res, "g_nonce", nonce);
    res.redirect(redirectUrl.href);
  } catch {
    res.redirect("/?error=google_failed");
  }
});

router.get("/auth/google/callback", async (req: Request, res: Response) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
    res.redirect("/");
    return;
  }
  try {
    const config = await getGoogleConfig();
    const callbackUrl = `${getOrigin(req)}/api/auth/google/callback`;
    const codeVerifier = req.cookies?.g_verifier;
    const expectedState = req.cookies?.g_state;
    const expectedNonce = req.cookies?.g_nonce;

    res.clearCookie("g_verifier", { path: "/" });
    res.clearCookie("g_state", { path: "/" });
    res.clearCookie("g_nonce", { path: "/" });

    const currentUrl = new URL(
      `${callbackUrl}?${new URL(req.url, `http://${req.headers.host}`).searchParams}`,
    );

    const tokens = await oidc.authorizationCodeGrant(config, currentUrl, {
      pkceCodeVerifier: codeVerifier,
      expectedState,
      expectedNonce,
      idTokenExpected: true,
    });

    const claims = tokens.claims();
    if (!claims) throw new Error("No claims");

    const user = await upsertSocialUser({
      id: claims.sub,
      email: claims.email as string | undefined,
      firstName: (claims.given_name as string | undefined) || null,
      lastName: (claims.family_name as string | undefined) || null,
      picture: (claims.picture as string | undefined) || null,
    });

    if (user.banned) {
      res.redirect("/?error=account_suspended");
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
    res.redirect("/studio");
  } catch {
    res.redirect("/?error=google_failed");
  }
});

router.get("/auth/microsoft", async (req: Request, res: Response) => {
  if (!process.env.MICROSOFT_CLIENT_ID || !process.env.MICROSOFT_CLIENT_SECRET) {
    res.redirect("/?error=microsoft_not_configured");
    return;
  }
  try {
    const config = await getMicrosoftConfig();
    const callbackUrl = `${getOrigin(req)}/api/auth/microsoft/callback`;
    const state = crypto.randomBytes(16).toString("hex");
    const nonce = oidc.randomNonce();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);

    const redirectUrl = oidc.buildAuthorizationUrl(config, {
      redirect_uri: callbackUrl,
      scope: "openid email profile",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      state,
      nonce,
    });

    setOAuthCookie(res, "ms_verifier", codeVerifier);
    setOAuthCookie(res, "ms_state", state);
    setOAuthCookie(res, "ms_nonce", nonce);
    res.redirect(redirectUrl.href);
  } catch {
    res.redirect("/?error=microsoft_failed");
  }
});

router.get("/auth/microsoft/callback", async (req: Request, res: Response) => {
  if (!process.env.MICROSOFT_CLIENT_ID) {
    res.redirect("/");
    return;
  }
  try {
    const config = await getMicrosoftConfig();
    const callbackUrl = `${getOrigin(req)}/api/auth/microsoft/callback`;
    const codeVerifier = req.cookies?.ms_verifier;
    const expectedState = req.cookies?.ms_state;
    const expectedNonce = req.cookies?.ms_nonce;

    res.clearCookie("ms_verifier", { path: "/" });
    res.clearCookie("ms_state", { path: "/" });
    res.clearCookie("ms_nonce", { path: "/" });

    const currentUrl = new URL(
      `${callbackUrl}?${new URL(req.url, `http://${req.headers.host}`).searchParams}`,
    );

    const tokens = await oidc.authorizationCodeGrant(config, currentUrl, {
      pkceCodeVerifier: codeVerifier,
      expectedState,
      expectedNonce,
      idTokenExpected: true,
    });

    const claims = tokens.claims();
    if (!claims) throw new Error("No claims");

    const name = (claims.name as string | undefined) || "";
    const parts = name.split(" ");
    const firstName = parts[0] || null;
    const lastName = parts.slice(1).join(" ") || null;

    const user = await upsertSocialUser({
      id: claims.sub,
      email: (claims.email as string | undefined) || null,
      firstName,
      lastName,
      picture: null,
    });

    if (user.banned) {
      res.redirect("/?error=account_suspended");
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
    res.redirect("/studio");
  } catch {
    res.redirect("/?error=microsoft_failed");
  }
});

export default router;
