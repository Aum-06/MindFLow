import type { Request, Response } from "express";
import {
  credentials,
  deletionInput,
  profileInput,
  registration,
  themeInput,
} from "../validation/auth-inputs.js";
import type { AuthOptions } from "../auth-options.js";
import { validatePassword } from "../security/passwords.js";
import { createAuthService } from "../services/auth-service.js";
import { issueToken, type SessionClaims, type TokenKind } from "../security/tokens.js";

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
    const user = await service.findTheme(claims.userId);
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
    const user = await service.findProfile(claims.userId);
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
    const parsed = themeInput.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "INVALID_INPUT", message: "Check theme value" } });
      return;
    }
    const changed = await service.updatePreferences(claims, parsed.data);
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
    const changed = await service.updatePreferences(claims, parsed.data);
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
    const changed = await service.revokeOtherSessions(claims);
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
    const parsed = deletionInput.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: { code: "INVALID_INPUT", message: "Confirm your password and request" } });
      return;
    }
    const changed = await service.requestDeletion(claims, parsed.data.password);
    if (changed === "incorrect_password") {
      res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Incorrect password" } });
      return;
    }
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
