import { SignJWT, jwtVerify } from "jose";

export type TokenKind = "access" | "refresh";

export interface TokenConfig {
  key: Uint8Array;
  issuer: string;
  audience: string;
}

export interface SessionClaims {
  userId: string;
  sessionId: string;
}

/** Issue a scoped token; the caller chooses an expiry no later than the session deadline. */
export async function issueToken(
  config: TokenConfig,
  kind: TokenKind,
  claims: SessionClaims,
  expiresAt: Date,
): Promise<string> {
  return new SignJWT({ sid: claims.sessionId, kind })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(config.issuer)
    .setAudience(config.audience)
    .setSubject(claims.userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(config.key);
}

/** Verify signature and scope before a caller checks current account and session state. */
export async function verifyToken(
  config: TokenConfig,
  kind: TokenKind,
  token: string,
): Promise<SessionClaims> {
  const { payload, protectedHeader } = await jwtVerify(token, config.key, {
    algorithms: ["HS256"],
    issuer: config.issuer,
    audience: config.audience,
    requiredClaims: ["sub", "sid", "kind", "iat", "exp"],
  });
  if (
    protectedHeader.typ !== "JWT" ||
    payload.kind !== kind ||
    typeof payload.sub !== "string" ||
    typeof payload.sid !== "string" ||
    !payload.sub ||
    !payload.sid
  ) {
    throw new Error("Invalid token claims");
  }
  return { userId: payload.sub, sessionId: payload.sid };
}
