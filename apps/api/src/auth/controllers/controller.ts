import type { Request, Response } from "express";
import { z } from "zod";
import type { createDatabase } from "@mindflow/database";
import { validatePassword, verifyPassword } from "../security/passwords.js";
import { createAuthService } from "../services/service.js";
import {
  issueToken,
  type SessionClaims,
  type TokenConfig,
  type TokenKind,
} from "../security/tokens.js";

type Database = ReturnType<typeof createDatabase>;
export interface AuthOptions {
  database: Database;
  tokens: TokenConfig;
  origins: string[];
  secureCookies: boolean;
  dummyHash: string;
}
const credentials = z.object({ email: z.email().max(254), password: z.string().max(1024) });
const registration = credentials.extend({
  displayName: z.string().trim().min(1).max(100).optional(),
});
const profileInput = z
  .object({
    displayName: z.string().trim().min(1).max(100).nullable(),
    theme: z.enum(["system", "light", "dark"]),
    timezone: z
      .string()
      .min(1)
      .max(100)
      .refine((value) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }),
  })
  .strict();
const DAY = 24 * 60 * 60 * 1000;
const names = { access: "mindflow_access", refresh: "mindflow_refresh" } as const;
function cookieValue(req: Request, name: string): string | undefined {
  const parts = (req.headers.cookie ?? "").split(";");
  const match = parts.map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return match?.slice(name.length + 1);
}
export function createAuthController(options: AuthOptions) {
  const service = createAuthService(options.database, options.tokens, options.dummyHash);
  const { sessions: store, repository } = service;
  const cookie = {
    httpOnly: true,
    secure: options.secureCookies,
    sameSite: "lax" as const,
    path: "/api",
  };
  async function identify(req: Request, kind: TokenKind): Promise<SessionClaims | null> {
    return service.identify(cookieValue(req, names[kind]), kind);
  }
  async function setAccess(res: Response, claims: SessionClaims, deadline: Date) {
    const expiry = new Date(Math.min(Date.now() + 15 * 60_000, deadline.getTime()));
    res.cookie(names.access, await issueToken(options.tokens, "access", claims, expiry), {
      ...cookie,
      expires: expiry,
    });
  }
  const register = async (req: Request, res: Response) => {
    const parsed = registration.safeParse(req.body);
    if (!parsed.success || !validatePassword(parsed.data.password)) {
      res
        .status(400)
        .json({ error: { code: "INVALID_INPUT", message: "Check your email and password" } });
      return;
    }
    await service.register(parsed.data.email, parsed.data.password, parsed.data.displayName);
    res.status(202).json({ message: "If registration is available, you can sign in." });
  };
  const login = async (req: Request, res: Response) => {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: { code: "INVALID_INPUT", message: "Check your email and password" } });
      return;
    }
    const user = await service.authenticate(parsed.data.email, parsed.data.password);
    if (!user) {
      res
        .status(401)
        .json({ error: { code: "UNAUTHENTICATED", message: "Invalid email or password" } });
      return;
    }
    const deadline = new Date(Date.now() + 30 * DAY);
    const claims = await store.create(user.id, deadline, user.lifecycleVersion);
    if (!claims) {
      res
        .status(401)
        .json({ error: { code: "UNAUTHENTICATED", message: "Invalid email or password" } });
      return;
    }
    await setAccess(res, claims, deadline);
    res.cookie(names.refresh, await issueToken(options.tokens, "refresh", claims, deadline), {
      ...cookie,
      expires: deadline,
    });
    res.json({ email: user.email });
  };
  const refresh = async (req: Request, res: Response) => {
    const claims = await identify(req, "refresh");
    if (!claims) {
      res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in required" } });
      return;
    }
    const session = await repository.findSessionDeadline(claims.sessionId);
    if (!session) {
      res.status(401).end();
      return;
    }
    await setAccess(res, claims, session.expiresAt);
    res.json({ ok: true });
  };
  const me = async (req: Request, res: Response) => {
    const claims = await identify(req, "access");
    if (!claims) {
      res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in required" } });
      return;
    }
    const user = await repository.findEmail(claims.userId);
    if (!user) {
      res.status(401).end();
      return;
    }
    res.json(user);
  };
  const logout = async (req: Request, res: Response) => {
    const claims = (await identify(req, "refresh")) ?? (await identify(req, "access"));
    if (!claims) {
      res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in required" } });
      return;
    }
    if (!(await store.revoke(claims))) {
      res.status(503).json({ error: { code: "RETRY", message: "Please retry" } });
      return;
    }
    res.clearCookie(names.access, cookie);
    res.clearCookie(names.refresh, cookie);
    res.json({ ok: true });
  };
  const theme = async (req: Request, res: Response) => {
    const claims = (await identify(req, "access")) ?? (await identify(req, "refresh"));
    if (!claims) {
      res.status(401).end();
      return;
    }
    const user = await options.database.user.findUnique({
      where: { id: claims.userId },
      select: { theme: true },
    });
    if (!user) {
      res.status(401).end();
      return;
    }
    res.json(user);
  };
  const profile = async (req: Request, res: Response) => {
    const claims = await identify(req, "access");
    if (!claims) {
      res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in required" } });
      return;
    }
    const user = await options.database.user.findUnique({
      where: { id: claims.userId },
      select: {
        displayName: true,
        email: true,
        emailVerifiedAt: true,
        theme: true,
        timezone: true,
      },
    });
    if (!user) {
      res.status(401).end();
      return;
    }
    res.setHeader("X-MindFlow-User", claims.userId);
    res.json(user);
  };
  const updateTheme = async (req: Request, res: Response) => {
    const claims = await identify(req, "access");
    if (!claims) {
      res.status(401).end();
      return;
    }
    const parsed = z
      .object({ theme: z.enum(["system", "light", "dark"]) })
      .strict()
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "INVALID_INPUT", message: "Check theme value" } });
      return;
    }
    const changed = await options.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
      const active = await tx.session.count({
        where: {
          id: claims.sessionId,
          userId: claims.userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
          user: { status: "active" },
        },
      });
      if (!active) return false;
      await tx.user.update({ where: { id: claims.userId }, data: { theme: parsed.data.theme } });
      return true;
    });
    if (!changed) {
      res.status(401).end();
      return;
    }
    res.json({ ok: true });
  };
  const updateProfile = async (req: Request, res: Response) => {
    const claims = await identify(req, "access");
    if (!claims) {
      res.status(401).end();
      return;
    }
    const parsed = profileInput.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: { code: "INVALID_INPUT", message: "Check your profile values" } });
      return;
    }
    const changed = await options.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
      const active = await tx.session.count({
        where: {
          id: claims.sessionId,
          userId: claims.userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
          user: { status: "active" },
        },
      });
      if (!active) return false;
      await tx.user.update({ where: { id: claims.userId }, data: parsed.data });
      return true;
    });
    if (!changed) {
      res.status(401).end();
      return;
    }
    res.json({ ok: true });
  };
  const revokeOthers = async (req: Request, res: Response) => {
    const claims = await identify(req, "access");
    if (!claims) {
      res.status(401).end();
      return;
    }
    const changed = await options.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
      const active = await tx.session.count({
        where: {
          id: claims.sessionId,
          userId: claims.userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
          user: { status: "active" },
        },
      });
      if (!active) return false;
      await tx.session.updateMany({
        where: { userId: claims.userId, id: { not: claims.sessionId }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return true;
    });
    if (!changed) {
      res.status(401).end();
      return;
    }
    res.json({ ok: true });
  };
  const requestDeletion = async (req: Request, res: Response) => {
    const claims = await identify(req, "access");
    if (!claims) {
      res.status(401).end();
      return;
    }
    const parsed = z
      .object({ password: z.string().max(1024), confirm: z.literal(true) })
      .strict()
      .safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: { code: "INVALID_INPUT", message: "Confirm your password and request" } });
      return;
    }
    const user = await options.database.user.findUnique({
      where: { id: claims.userId },
      select: { passwordHash: true },
    });
    if (!user?.passwordHash || !(await verifyPassword(user.passwordHash, parsed.data.password))) {
      res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Incorrect password" } });
      return;
    }
    const changed = await options.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
      const active = await tx.session.count({
        where: {
          id: claims.sessionId,
          userId: claims.userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
          user: { status: "active" },
        },
      });
      if (!active) return false;
      const now = new Date();
      const updated = await tx.user.updateMany({
        where: { id: claims.userId, status: "active", passwordHash: user.passwordHash },
        data: {
          status: "deletion_requested",
          deletionRequestedAt: now,
          lifecycleVersion: { increment: 1 },
        },
      });
      if (!updated.count) return false;
      await tx.session.updateMany({
        where: { userId: claims.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.accountLifecycleEvent.create({
        data: {
          targetId: claims.userId,
          actor: `user:${claims.userId}`,
          action: "deletion_requested",
        },
      });
      return true;
    });
    if (!changed) {
      res.status(401).end();
      return;
    }
    res.clearCookie(names.access, cookie);
    res.clearCookie(names.refresh, cookie);
    res.json({ ok: true });
  };
  return {
    register,
    login,
    refresh,
    me,
    logout,
    profile,
    theme,
    updateTheme,
    updateProfile,
    revokeOthers,
    requestDeletion,
  };
}
